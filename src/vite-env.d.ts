/// <reference types="vite/client" />

declare module "shapefile" {
  export interface Source<T> {
    read(): Promise<{ done: boolean; value: T }>;
  }
  export function open(
    shp: string | ArrayBuffer | Uint8Array,
    dbf?: string | ArrayBuffer | Uint8Array,
    options?: { encoding?: string }
  ): Promise<Source<any>>;
}
