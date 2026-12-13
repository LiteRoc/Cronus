// src/types/Part.ts

export const supplySources = {
    sigma: 'Sigma',
    hospital: 'Hospital',
    vendor: 'Vendor',
    unknown: 'Unknown',
} as const;
export type SupplySource = keyof typeof supplySources;

export interface Part {
    _id: string,
    manufacturerId?: string | null;
    supplierId?: string | null;
    partNumber: string,
    description: string,
    price: number,
    quantityOnHand: number,
    location: string,

    status: string,

    createdBy: string,
    updatedBy: string
}