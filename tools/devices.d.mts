export interface DeviceSpec {
  w: number; h: number; dpr: number;
  safe: { t: number; r: number; b: number; l: number };
  fold?: { x: number; y: number; w: number; h: number; axis: 'v' | 'h'; active: boolean };
}
export const DEVICES: Record<string, DeviceSpec>;
