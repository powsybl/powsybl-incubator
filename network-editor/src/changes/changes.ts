import type { ElementType, EquipmentProperties, FeederDirection } from '../types.ts';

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

export type Extra = Record<string, unknown>;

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

export interface CreateSwitch {
    kind: 'CREATE_SWITCH';
    id: string;
    voltageLevelId: string;
    switchKind: SwitchKind;
    node1: number;
    node2: number;
    open: boolean;
}

export interface CreateBusbarSection {
    kind: 'CREATE_BUSBAR_SECTION';
    id: string;
    voltageLevelId: string;
    busbarIndex: number;
    sectionIndex: number;
}

export interface CreateCouplingDevice {
    kind: 'CREATE_COUPLING_DEVICE';
    voltageLevelId: string;
    busOrBusbarSectionId1: string;
    busOrBusbarSectionId2: string;
}

export interface RemoveFeederBay {
    kind: 'REMOVE_FEEDER_BAY';
    connectableId: string;
    equipmentType?: EquipmentType;
}

export interface RemoveElement {
    kind: 'REMOVE_ELEMENT';
    id: string;
    equipmentType?: EquipmentType;
}

export interface MoveFeederBay {
    kind: 'MOVE_FEEDER_BAY';
    connectableId: string;
    targetVoltageLevelId: string;
    targetBusOrBusbarSectionId?: string;
    positionOrder?: number;
    direction?: FeederDirection;
    side?: BranchSide;
}

export interface UpdateAttributes {
    kind: 'UPDATE_ATTRIBUTES';
    equipmentType?: EquipmentType;
    id: string;
    attributes: EquipmentProperties;
    extra?: Extra;
}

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

export function equipmentTypeOf(type: ElementType): EquipmentType | undefined {
    return type === 'UNKNOWN' ? undefined : EQUIPMENT_TYPES[type];
}

export function switchKind(type: ElementType): SwitchKind {
    return type === 'DISCONNECTOR' || type === 'LOAD_BREAK_SWITCH' ? type : 'BREAKER';
}
