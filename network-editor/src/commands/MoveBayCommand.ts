import type { Command } from './Command.ts';
import type { BranchSide, NetworkChange } from '../changes/changes.ts';
import type { BayPosition, BusbarTarget, EquipmentTarget, OrderClaim } from '../types.ts';

export class MoveBayCommand implements Command {
    readonly pendingMarker: { targetId: string; nodeId: string; label: string };

    readonly orderClaims: readonly OrderClaim[];

    constructor(
        private readonly feeder: EquipmentTarget,
        private readonly destination: BusbarTarget,
        markerNodeId: string,
        private readonly position: BayPosition,
        feederNodeId: string,
        private readonly side: BranchSide | undefined,
    ) {
        this.orderClaims = [{
            vlId: destination.vlId,
            sectionIndex: destination.sectionIndex,
            order: position.order,
            direction: position.direction,
            vacatedNodeId: feederNodeId,
        }];
        this.pendingMarker = {
            targetId: feeder.id,
            nodeId: markerNodeId,
            label: `→ ${destination.busbarSectionId}`,
        };
    }

    get equipmentId(): string {
        return this.feeder.equipmentId;
    }

    execute(): void {}

    undo(): void {}

    toChanges(): NetworkChange[] {
        return [{
            kind: 'MOVE_FEEDER_BAY',
            connectableId: this.equipmentId,
            targetVoltageLevelId: this.destination.vlId,
            targetBusOrBusbarSectionId: this.destination.busbarSectionId,
            positionOrder: this.position.order,
            direction: this.position.direction,
            side: this.side,
        }];
    }
}
