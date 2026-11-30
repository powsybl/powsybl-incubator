import type {
    CreateBusbarSection,
    CreateCouplingDevice,
    CreateFeederBay,
    CreateInjection,
    CreateSwitch,
    Extra,
    MoveFeederBay,
    NetworkChange,
    RemoveElement,
    RemoveFeederBay,
    UpdateAttributes,
} from './changes.ts';

type Creation = CreateFeederBay | CreateInjection | CreateSwitch | CreateBusbarSection;

type Removal = RemoveFeederBay | RemoveElement;

/** Output order: removals free ids before renames and creations reuse them; equal ranks keep their order. */
const RANK: Record<NetworkChange['kind'], number> = {
    REMOVE_FEEDER_BAY: 0,
    REMOVE_ELEMENT: 0,
    RENAME: 1,
    CREATE_FEEDER_BAY: 2,
    CREATE_INJECTION: 2,
    CREATE_SWITCH: 2,
    CREATE_BUSBAR_SECTION: 2,
    CREATE_COUPLING_DEVICE: 3,
    UPDATE_ATTRIBUTES: 4,
    MOVE_FEEDER_BAY: 5,
};

interface CouplingHistory {
    change: CreateCouplingDevice;
    ends: [EquipmentHistory, EquipmentHistory];
}

interface EquipmentHistory {
    originalId: string;
    currentId: string;
    creation?: Creation;
    removal?: Removal;
    update?: UpdateAttributes;
    move?: MoveFeederBay;
}

/**
 * Turns the raw list of edits into the shortest equivalent change set:
 * 1. group the edits by equipment, following renames;
 * 2. emit one compact history per equipment (create + remove cancel out, edits fold into creations...);
 * 3. order the result by kind (`RANK`).
 */
export function normalizeChanges(changes: readonly NetworkChange[]): NetworkChange[] {
    const { histories, couplings } = groupByEquipment(changes);
    if (hasRenameCycle(histories)) return [...changes];

    const emitted = [...histories.flatMap(emit), ...couplings.map(emitCoupling)];
    return emitted.sort((a, b) => RANK[a.kind] - RANK[b.kind]);
}

/** `byCurrentId` follows renames: a later edit targets the equipment by its latest id. */
function groupByEquipment(
    changes: readonly NetworkChange[],
): { histories: EquipmentHistory[]; couplings: CouplingHistory[] } {
    const histories: EquipmentHistory[] = [];
    const couplings: CouplingHistory[] = [];
    const byCurrentId = new Map<string, EquipmentHistory>();

    const start = (equipmentId: string, creation?: Creation): EquipmentHistory => {
        const history: EquipmentHistory = { originalId: equipmentId, currentId: equipmentId, creation };
        histories.push(history);
        byCurrentId.set(equipmentId, history);
        return history;
    };
    const historyOf = (equipmentId: string): EquipmentHistory => byCurrentId.get(equipmentId) ?? start(equipmentId);

    for (const change of changes) {
        if (change.kind === 'CREATE_COUPLING_DEVICE') {
            const ends: [EquipmentHistory, EquipmentHistory] = [
                historyOf(change.busOrBusbarSectionId1),
                historyOf(change.busOrBusbarSectionId2),
            ];
            couplings.push({ change, ends });
            continue;
        }
        if (isCreation(change)) {
            start(change.id, structuredClone(change));
            continue;
        }

        const equipmentId = equipmentIdOf(change);
        const history = historyOf(equipmentId);
        record(history, change);

        byCurrentId.delete(equipmentId);
        if (!history.removal) byCurrentId.set(history.currentId, history);
    }
    return { histories, couplings };
}

function emitCoupling({ change, ends }: CouplingHistory): CreateCouplingDevice {
    return { ...change, busOrBusbarSectionId1: ends[0].currentId, busOrBusbarSectionId2: ends[1].currentId };
}

function record(history: EquipmentHistory, change: NetworkChange): void {
    switch (change.kind) {
        case 'REMOVE_FEEDER_BAY':
        case 'REMOVE_ELEMENT':
            history.removal = change;
            break;
        case 'RENAME':
            history.currentId = change.newId;
            break;
        case 'MOVE_FEEDER_BAY':
            history.move = change;
            break;
        case 'UPDATE_ATTRIBUTES':
            history.update = mergeUpdates(history.update, change);
            break;
    }
}

/** Successive updates of one equipment make one: the later attributes and extra win. */
function mergeUpdates(previous: UpdateAttributes | undefined, next: UpdateAttributes): UpdateAttributes {
    if (!previous) return next;
    return {
        kind: 'UPDATE_ATTRIBUTES',
        equipmentType: next.equipmentType ?? previous.equipmentType,
        id: next.id,
        attributes: { ...previous.attributes, ...next.attributes },
        extra: mergeExtra(previous.extra, next.extra),
    };
}

/** An empty extra stays absent: a PowSyBl backend never sees one. */
function mergeExtra(previous: Extra | undefined, next: Extra | undefined): Extra | undefined {
    const merged = { ...previous, ...next };
    return Object.keys(merged).length > 0 ? merged : undefined;
}

/** A rename chain like A→B, B→A cannot be replayed as single renames: the list is then kept as is. */
function hasRenameCycle(histories: readonly EquipmentHistory[]): boolean {
    const renamed = histories.filter((history) => !history.creation && history.originalId !== history.currentId);
    const freedIds = new Set(renamed.map((history) => history.originalId));
    return renamed.some((history) => freedIds.has(history.currentId));
}

function emit(history: EquipmentHistory): NetworkChange[] {
    if (history.creation && history.removal) return [];
    if (history.creation) return emitCreated(history, history.creation);
    if (history.removal) return [removalOf(history, history.removal)];
    return emitExisting(history);
}

function emitExisting(history: EquipmentHistory): NetworkChange[] {
    const { originalId, currentId, update, move } = history;
    const emitted: NetworkChange[] = [];
    if (originalId !== currentId) emitted.push({ kind: 'RENAME', id: originalId, newId: currentId });
    if (update) emitted.push({ ...update, id: currentId });
    if (move) emitted.push(moveOf(history, move));
    return emitted;
}

/** Edits of a created equipment fold into its creation: a single change creates it as it ends up. */
function emitCreated(history: EquipmentHistory, creation: Creation): NetworkChange[] {
    creation.id = history.currentId;
    switch (creation.kind) {
        case 'CREATE_BUSBAR_SECTION':
            return [creation];
        case 'CREATE_SWITCH': {
            const open = history.update?.attributes.open;
            if (typeof open === 'boolean') creation.open = open;
            return withMove(history, creation);
        }
        case 'CREATE_INJECTION':
            // The switch of an injection behind a switch keeps its id: a rename only touches the injection.
            withUpdate(history, creation);
            return withMove(history, creation);
        case 'CREATE_FEEDER_BAY':
            withUpdate(history, creation);
            withPlacement(history, creation);
            return [creation];
    }
}

function withUpdate(history: EquipmentHistory, creation: CreateFeederBay | CreateInjection): void {
    if (!history.update) return;
    creation.attributes = { ...creation.attributes, ...history.update.attributes };
    const extra = mergeExtra(creation.extra, history.update.extra);
    if (extra) creation.extra = extra;
}

/** A created bay that is moved is created where it ends up. */
function withPlacement(history: EquipmentHistory, creation: CreateFeederBay): void {
    const move = history.move;
    if (!move) return;
    if (move.targetBusOrBusbarSectionId !== undefined) creation.busOrBusbarSectionId = move.targetBusOrBusbarSectionId;
    if (move.positionOrder !== undefined) creation.positionOrder = move.positionOrder;
    if (move.direction !== undefined) creation.direction = move.direction;
}

/** Only a feeder bay is created where it ends up: other creations are followed by their move. */
function withMove(history: EquipmentHistory, creation: Creation): NetworkChange[] {
    return history.move ? [creation, moveOf(history, history.move)] : [creation];
}

function removalOf(history: EquipmentHistory, removal: Removal): Removal {
    return removal.kind === 'REMOVE_FEEDER_BAY'
        ? { ...removal, connectableId: history.originalId }
        : { ...removal, id: history.originalId };
}

function moveOf(history: EquipmentHistory, move: MoveFeederBay): MoveFeederBay {
    return { ...move, connectableId: history.currentId };
}

function isCreation(change: NetworkChange): change is Creation {
    return change.kind === 'CREATE_FEEDER_BAY'
        || change.kind === 'CREATE_INJECTION'
        || change.kind === 'CREATE_SWITCH'
        || change.kind === 'CREATE_BUSBAR_SECTION';
}

function equipmentIdOf(change: Exclude<NetworkChange, CreateCouplingDevice | Creation>): string {
    return change.kind === 'REMOVE_FEEDER_BAY' || change.kind === 'MOVE_FEEDER_BAY' ? change.connectableId : change.id;
}
