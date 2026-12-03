import { describe, expect, it } from 'vitest';
import { splitValues } from './actions.ts';
import type { PropertyDescriptor } from './properties.ts';

const SCHEMA: PropertyDescriptor[] = [
    { key: 'p0', type: 'number' },
    { key: 'loadType', type: 'select' },
];

describe('splitValues', () => {
    it('keeps the scalar values of the schema keys as attributes and the other values as extra', () => {
        expect(splitValues(SCHEMA, { p0: 10, loadType: 'UNDEFINED', equipmentName: 'A', properties: [1] })).toEqual({
            attributes: { p0: 10, loadType: 'UNDEFINED' },
            extra: { equipmentName: 'A', properties: [1] },
        });
    });

    it('drops null and undefined values', () => {
        expect(splitValues(SCHEMA, { p0: null, equipmentName: undefined, connectionName: null })).toEqual({ attributes: {} });
    });

    it('leaves extra out when every value is known', () => {
        expect(splitValues(SCHEMA, { p0: 10 })).not.toHaveProperty('extra');
    });
});
