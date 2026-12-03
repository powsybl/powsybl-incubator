import type { PendingCreateCommand } from './Command.ts';
import type { EditorModel } from '../model/EditorModel.ts';
import { equipmentTypeOf, type EquipmentType, type Extra, type NetworkChange } from '../changes/changes.ts';
import {
    NODE_COMPONENT_TYPE,
    newCreatedNodeId,
    toDirection,
    type BayPosition,
    type BusbarTarget,
    type CreateSpec,
    type ElementType,
    type EquipmentProperties,
    type NodeMetadata,
    type NodeTarget,
    type OrderClaim,
} from '../types.ts';

export class CreateCommand implements PendingCreateCommand {
    private readonly node: NodeMetadata;

    constructor(
        readonly equipmentId: string,
        private readonly type: ElementType,
        private readonly target: NodeTarget | BusbarTarget,
        private readonly properties: EquipmentProperties,
        private readonly model: EditorModel,
        private readonly bay?: BayPosition,
        private readonly extra?: Extra,
    ) {
        this.node = {
            id: newCreatedNodeId(equipmentId),
            equipmentId,
            componentType: NODE_COMPONENT_TYPE[type],
            vid: target.vlId,
            iidmNode: target.kind === 'NODE' ? target.node : undefined,
            order: bay?.order,
            direction: bay?.direction,
        };
    }

    get pendingMarker(): { targetId: string; nodeId: string; label: string; elementId: string } | undefined {
        if (!this.isInModel) return undefined;
        const { target, node } = this;
        const label = node.equipmentId ?? this.equipmentId;
        return { targetId: target.id, nodeId: target.id, label, elementId: node.id };
    }

    get orderClaims(): OrderClaim[] | undefined {
        const { target, node } = this;
        if (!this.isInModel || target.kind !== 'BUSBAR' || node.order === undefined) return undefined;
        return [{ vlId: target.vlId, sectionIndex: target.sectionIndex, order: node.order }];
    }

    execute(): void {
        this.model.addNode(this.node);
        this.model.replaceProperties(this.equipmentId, this.properties);
    }

    undo(): void {
        this.model.removeNode(this.node.id);
        this.model.clearProperties(this.equipmentId);
    }

    toChanges(): NetworkChange[] {
        const { target, equipmentId: id, properties, extra } = this;
        const equipmentType = equipmentTypeOf(this.type) as EquipmentType;
        if (target.kind === 'NODE') {
            return [{
                kind: 'CREATE_INJECTION',
                equipmentType,
                id,
                voltageLevelId: target.vlId,
                node: target.node,
                attributes: { ...properties },
                ...(extra && { extra }),
            }];
        }
        return [{
            kind: 'CREATE_FEEDER_BAY',
            equipmentType,
            id,
            voltageLevelId: target.vlId,
            busOrBusbarSectionId: target.busbarSectionId,
            positionOrder: this.bay?.order,
            direction: this.bay?.direction,
            attributes: { ...properties },
            ...(extra && { extra }),
        }];
    }

    get createSpec(): CreateSpec {
        const equipmentId = this.node.equipmentId ?? this.equipmentId;
        return {
            type: this.type,
            properties: this.model.getProperties(equipmentId),
            provisionalId: equipmentId,
            order: this.node.order,
            direction: toDirection(this.node.direction),
        };
    }

    private get isInModel(): boolean {
        return this.model.getNodeById(this.node.id) !== undefined;
    }
}
