import type { Command } from './Command.ts';
import type { EditorModel } from '../model/EditorModel.ts';
import type { NetworkChange } from '../changes/changes.ts';

export class CreateBusbarCommand implements Command {
    constructor(
        readonly equipmentId: string,
        readonly vlId: string,
        readonly busbarIndex: number,
        private readonly model: EditorModel,
    ) {}

    execute(): void {
        this.model.reserveId(this.equipmentId);
    }

    undo(): void {
        this.model.releaseId(this.equipmentId);
    }

    toChanges(): NetworkChange[] {
        // A new busbar is drawn on a busbar of its own, so it holds the first section.
        return [{
            kind: 'CREATE_BUSBAR_SECTION',
            id: this.equipmentId,
            voltageLevelId: this.vlId,
            busbarIndex: this.busbarIndex,
            sectionIndex: 1,
        }];
    }
}
