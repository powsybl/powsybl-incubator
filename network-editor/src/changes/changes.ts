import type { ElementType, EquipmentProperties, FeederDirection } from '../types.ts';

/**
 * The change set emitted by the editor: what the user did on the diagram, in the PowSyBl vocabulary.
 * Each `kind` is named after its powsybl-iidm-modification class when there is one (CreateFeederBay,
 * CreateCouplingDevice, RemoveFeederBay, MoveFeederBay), and its fields after the builder parameters or the
 * pypowsybl columns. Attribute names are the IIDM ones (p0, targetP, voltageRegulatorOn...).
 * Optional fields are left out when they have no value.
 */

export type EquipmentType =
    | 'LOAD'
    | 'GENERATOR'
    | 'BATTERY'
    | 'SHUNT_COMPENSATOR'
    | 'STATIC_VAR_COMPENSATOR'
    | 'VSC_CONVERTER_STATION'
    | 'LCC_CONVERTER_STATION'
    | 'BOUNDARY_LINE'
    | 'GROUND'
    | 'LINE'
    | 'TWO_WINDINGS_TRANSFORMER'
    | 'THREE_WINDINGS_TRANSFORMER'
    | 'SWITCH'
    | 'BUSBAR_SECTION';

export type SwitchKind = 'BREAKER' | 'DISCONNECTOR' | 'LOAD_BREAK_SWITCH';

export type BranchSide = 'ONE' | 'TWO' | 'THREE';

/**
 * Host data: the values given to `action.run(values)` outside the editor schema, null ones aside.
 * The editor never reads them: it merges them per equipment (the last value wins) and hands them back.
 * Only on the changes a form produces, and absent when empty. A PowSyBl backend ignores them.
 */
export type Extra = Record<string, unknown>;

/** A new injection in a new feeder bay on a busbar section: CreateFeederBay, pypowsybl `create_<type>_bay`. */
export interface CreateFeederBay {
    kind: 'CREATE_FEEDER_BAY';
    equipmentType: EquipmentType;
    id: string;
    voltageLevelId: string;
    busOrBusbarSectionId: string;
    positionOrder?: number;
    direction?: FeederDirection;
    attributes: EquipmentProperties;
    extra?: Extra;
}

/** A new injection on an existing node, or behind a new switch from that node: IIDM adder `setNode`. */
export interface CreateInjection {
    kind: 'CREATE_INJECTION';
    equipmentType: EquipmentType;
    id: string;
    voltageLevelId: string;
    node: number;
    switch?: { id: string; kind: SwitchKind };
    attributes: EquipmentProperties;
    extra?: Extra;
}

/** A new switch between two existing nodes: `NodeBreakerView.newSwitch()`, pypowsybl `create_switches`. */
export interface CreateSwitch {
    kind: 'CREATE_SWITCH';
    id: string;
    voltageLevelId: string;
    switchKind: SwitchKind;
    node1: number;
    node2: number;
    open: boolean;
}

/** A new busbar section, placed with BusbarSectionPosition: pypowsybl `create_busbar_sections`. */
export interface CreateBusbarSection {
    kind: 'CREATE_BUSBAR_SECTION';
    id: string;
    voltageLevelId: string;
    busbarIndex: number;
    sectionIndex: number;
}

/** CreateCouplingDevice, pypowsybl `create_coupling_device`. */
export interface CreateCouplingDevice {
    kind: 'CREATE_COUPLING_DEVICE';
    voltageLevelId: string;
    busOrBusbarSectionId1: string;
    busOrBusbarSectionId2: string;
}

/** RemoveFeederBay, pypowsybl `remove_feeder_bays`: the connectable and its switches. */
export interface RemoveFeederBay {
    kind: 'REMOVE_FEEDER_BAY';
    connectableId: string;
    equipmentType?: EquipmentType;
}

/** One identifiable alone: `remove()`, pypowsybl `remove_elements`. */
export interface RemoveElement {
    kind: 'REMOVE_ELEMENT';
    id: string;
    equipmentType?: EquipmentType;
}

/** MoveFeederBay to another busbar section, and/or a new ConnectablePosition (order, direction). */
export interface MoveFeederBay {
    kind: 'MOVE_FEEDER_BAY';
    connectableId: string;
    targetVoltageLevelId: string;
    targetBusOrBusbarSectionId?: string;
    positionOrder?: number;
    direction?: FeederDirection;
    side?: BranchSide;
}

/** IIDM setters, pypowsybl `update_<type>s`. A switch opens or closes through `open`. */
export interface UpdateAttributes {
    kind: 'UPDATE_ATTRIBUTES';
    equipmentType?: EquipmentType;
    id: string;
    attributes: EquipmentProperties;
    extra?: Extra;
}

/** Specific to the editor: IIDM has no id change, the backend decides how to apply it. */
export interface Rename {
    kind: 'RENAME';
    id: string;
    newId: string;
}

export type NetworkChange =
    | CreateFeederBay
    | CreateInjection
    | CreateSwitch
    | CreateBusbarSection
    | CreateCouplingDevice
    | RemoveFeederBay
    | RemoveElement
    | MoveFeederBay
    | UpdateAttributes
    | Rename;

const EQUIPMENT_TYPES: Record<Exclude<ElementType, 'UNKNOWN'>, EquipmentType> = {
    BUS: 'BUSBAR_SECTION',
    LOAD: 'LOAD',
    GENERATOR: 'GENERATOR',
    BATTERY: 'BATTERY',
    SHUNT: 'SHUNT_COMPENSATOR',
    STATIC_VAR_COMPENSATOR: 'STATIC_VAR_COMPENSATOR',
    VSC_CONVERTER_STATION: 'VSC_CONVERTER_STATION',
    LCC_CONVERTER_STATION: 'LCC_CONVERTER_STATION',
    BOUNDARY_LINE: 'BOUNDARY_LINE',
    GROUND: 'GROUND',
    LINE: 'LINE',
    TWO_WINDINGS_TRANSFORMER: 'TWO_WINDINGS_TRANSFORMER',
    THREE_WINDINGS_TRANSFORMER: 'THREE_WINDINGS_TRANSFORMER',
    BREAKER: 'SWITCH',
    DISCONNECTOR: 'SWITCH',
    LOAD_BREAK_SWITCH: 'SWITCH',
};

/** The IIDM type of an element, undefined when the diagram does not tell it. */
export function equipmentTypeOf(type: ElementType): EquipmentType | undefined {
    return type === 'UNKNOWN' ? undefined : EQUIPMENT_TYPES[type];
}

export function switchKind(type: ElementType): SwitchKind {
    return type === 'DISCONNECTOR' || type === 'LOAD_BREAK_SWITCH' ? type : 'BREAKER';
}
