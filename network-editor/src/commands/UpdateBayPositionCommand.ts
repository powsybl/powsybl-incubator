import type { Command } from './Command.ts';
import type { NetworkChange } from '../changes/changes.ts';
import type { EditorModel } from '../model/EditorModel.ts';
import type { SvgDomService } from '../dom/SvgDomService.ts';
import type {
    BayPosition,
    BaySlot,
    EquipmentTarget,
    NodeMetadata,
    OrderClaim,
} from '../types.ts';
import type { BayTurn } from '../layout/bayFlip.ts';

export class UpdateBayPositionCommand implements Command {

    readonly orderClaims: readonly OrderClaim[];

    constructor(
        private readonly feeder: EquipmentTarget,
        private readonly node: NodeMetadata,
        slot: BaySlot,
        readonly position: BayPosition,
        private readonly dom: SvgDomService,
        private readonly model: EditorModel,
        private readonly turn?: BayTurn,
    ) {
        this.orderClaims = [{ ...slot, order: position.order, vacatedNodeId: node.id }];
    }

    get equipmentId(): string {
        return this.feeder.equipmentId;
    }

    execute(): void {
        if (!this.turn) return;

        this.dom.flipCell(this.turn.forth);
        for (const nodeId of this.turn.feederNodeIds) {
            this.model.setFeederDirection(nodeId, this.position.direction);
        }
    }

    undo(): void {
        if (!this.turn) return;

        this.dom.flipCell(this.turn.back);
        for (const nodeId of this.turn.feederNodeIds) {
            this.model.setFeederDirection(nodeId, this.turn.from);
        }
    }

    toChanges(): NetworkChange[] {
        return [{
            kind: 'MOVE_FEEDER_BAY',
            connectableId: this.equipmentId,
            targetVoltageLevelId: this.feeder.vlId,
            targetBusOrBusbarSectionId: this.model.connectedBusbarSection(this.node),
            positionOrder: this.position.order,
            direction: this.position.direction,
            side: this.model.feederSide(this.node),
        }];
    }
}
