import type { LeatherCamLayerDescriptor, LeatherCamLayerName } from './leather-cam-layers.js';

/** Pure declarative 8-layer leather CAM routing map (swapped by Vite knowledge-pack plugin). */
export const LEATHER_CAM_LAYER_MAP_DATA: Readonly<
  Record<LeatherCamLayerName, LeatherCamLayerDescriptor>
> = Object.freeze({
  cut: Object.freeze({
    layer: 'cut',
    operation: 'cut',
    dxfLayerName: 'CUT',
    strokeHex: '#FF0000',
    dxfAci: 1,
  }),
  overcut: Object.freeze({
    layer: 'overcut',
    operation: 'cut',
    dxfLayerName: 'OVERCUT',
    strokeHex: '#FF00FF',
    dxfAci: 6,
  }),
  stitch: Object.freeze({
    layer: 'stitch',
    operation: 'stitch',
    dxfLayerName: 'STITCH',
    strokeHex: '#0000FF',
    dxfAci: 5,
  }),
  skive: Object.freeze({
    layer: 'skive',
    operation: 'score',
    dxfLayerName: 'SKIVE',
    strokeHex: '#00AA00',
    dxfAci: 3,
  }),
  crease: Object.freeze({
    layer: 'crease',
    operation: 'crease',
    dxfLayerName: 'CREASE',
    strokeHex: '#FF8800',
    dxfAci: 30,
  }),
  'core-placement': Object.freeze({
    layer: 'core-placement',
    operation: 'engrave',
    dxfLayerName: 'CORE_PLACEMENT',
    strokeHex: '#00AAAA',
    dxfAci: 4,
  }),
  'dry-hinge': Object.freeze({
    layer: 'dry-hinge',
    operation: 'construction',
    dxfLayerName: 'DRY_HINGE',
    strokeHex: '#CCCC00',
    dxfAci: 2,
  }),
  'hardware-backer': Object.freeze({
    layer: 'hardware-backer',
    operation: 'cut',
    dxfLayerName: 'HARDWARE_BACKER',
    strokeHex: '#8800CC',
    dxfAci: 200,
  }),
});
