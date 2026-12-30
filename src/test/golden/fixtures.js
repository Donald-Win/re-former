// Wizard state used by the golden-file tests. Each generator gets its own fixture.
// Values are deliberately plain: a few realistic entries per form, no photos or
// signatures (both would make the output depend on image decoding).
const JOB = {
  npJobNumber: 'TC1234567',
  projectName: 'Test Site',
  pcoWONo: '50512345',
  ciwrNo: '78901',
  streetRoad: '42 Example Road',
  cityTown: 'Hamilton',
  district: 'Waikato',
  contractor: 'Test Contractor',
  namePrint: 'J. Smith',
  dateWorkCompleted: '2026-12-01',
  isnId: 'ISN1',
  certNo: 'EW1',
  signed: '',
}

const PLAN = {
  v: 1, north: 0, northSet: false,
  els: [
    { id: 'a', t: 'pt', kind: 'dot', x: 100, y: 100, label: 'Rod' },
    { id: 'b', t: 'ln', pattern: 'solid', color: 'black', weight: 'normal', x1: 100, y1: 100, x2: 200, y2: 100, label: 'Wire' },
  ],
}

const withJob = extra => ({ ...JOB, ...extra })

export const FIXTURES = {
  DistributionTransformer: withJob({
    transformerNo: 'TX-456', earthLeg1: '4.2', menUrban: '2.1', asBuiltEE: true, phaseA: true,
    dPoleBushing: 'Yes', eHvFuseSize: '100', jRW: '0.08',
    fCircuits: [{ rw: '416', wb: '418', br: '415', rn: '240', wn: '241', bn: '239' }],
    iCircuits: [{ r1r2: '2', w1w2: '3', b1b2: '1', neutral: true }],
    kPoints: [{ location: 'Pole P-204', restored: false }],
  }),

  EarthTest: withJob({
    siteId: 'SUB-1', equipmentEarthed: 'Transformer TX-789', earthTestType: 'New',
    earth1: { resistance: '12.5', rods: '2', depth: '1.8m' }, earth2: { resistance: '', rods: '', depth: '' },
    totalMEN: '1.8', conductorMaterial: 'Copper', conductorSize: '25mm²',
    belowGroundConnection: 'Shear Bolt', groundConditions: 'Clay', remarks: 'Dry',
    otherServicesInTrench: ['Gas'], comments: 'Test comment', plan: PLAN,
  }),

  ElecEquip: withJob({
    newEquipmentId: 'EQ-002', oldEquipmentId: 'EQ-001', manufacturer: 'ABB', model: 'M-X', serialNo: 'SN-1',
    equipmentType: 'Fused ABS', typeOfChange: 'New', ownership: 'Powerco', remoteControlled: 'No',
    equipmentRating: [{ equipmentId: 'SW1', normalState: 'Open', operatingVoltage: '11kV', voltageRating: '11kV', fuseSize: '100A' }],
    multiItems: [{ ir: 'I', equipmentId: 'EQ2', equipmentType: 'Line Fuse' }],
    comments: 'ok',
  }),

  ElecDistribution: withJob({
    distributionMain: 'Underground', undergroundCableDepth: '600', ownership: 'Powerco',
    cableRows: [{ voltage: '11kV', phase: 'Three', cableSize: '95mm²', material: 'ACSR', insulation: 'Bare', numberOfCables: '1', numberOfCores: '3', circuitLength: '150m' }],
    cableDuctUsed: 'Yes', cableDuctType: 'New', capped: 'Yes', drawWire: 'Yes', numberOfDucts: '2', ductSize: '100',
    gpsRequired: 'No', comments: 'Boundary unknown', plan: PLAN,
  }),

  HVInspection: withJob({
    siteId: 'SUB-123', other1: 'Visual check item', selectedEquip: ['abs'],
    visualChecks: { vc1: { abs: true } }, wtlName: 'J. Smith', wtlCertNo: 'EW1', fsName: 'A. Jones', fsSinNapa: 'SIN1',
  }),

  LvBox: withJob({
    boxRows: [{ equipIdNew: 'NEW-1', equipIdOld: 'OLD-1', address: '1 Test Road', manufacturer: 'ABB', model: 'M1',
      serviceOrDist: 'Service', numberOfDisconnects: '2', fuseHolders: '3x100A', typeOfChange: 'New', owner: 'Powerco' }],
    comments: 'Box comment',
  }),

  LvConnection: withJob({
    icpNumber: '0000123456789', cocNumber: 'COC-1', installedService: 'Underground cable', connectedTo: 'Box',
    poleServiceBoxNumber: 'BOX-1', conductorSize: '95mm²', conductorMaterial: 'ACSR', insulation: 'PVC',
    numberOfCables: '1', numberOfCores: '4', fuseSize: '63', numberOfPhases: '3', phaseColours: 'R/W/B',
    cableDuct: 'New', cableDuctNewSize: '100mm', workDescription: 'Installed new service.', plan: PLAN,
  }),

  Pole: withJob({
    oldPoleId: 'WKT-1', poleActivity: 'New', newPoleId: 'WKT-2', manufacturerPoleId: 'GP-1',
    poleCode: '12m (12kN) Goldpine', poleType: '1 Pole', gpsRequired: 'No', poleCondition: 'New',
    ownership: 'Powerco', crossarmActivity: 'New', poleLoading: 'In Line', sharedUse: 'Fibre',
    conductors: [{ level: '1', existing: 'E', size: '95mm²', material: 'ACSR', insulation: 'Bare', picker: 'manual' }],
    crossarms: [{ level: '1', existing: 'N', voltage: '11', endSize: 'A', length: '20', arms: '1', insulatorType: 'PN', armMaterial: 'T', wires: '3' }],
    accessories: ['Possum Guard'], absId: 'EQ1', workDescription: 'Installed pole.', plan: PLAN,
  }),

  Transformer: withJob({
    transformerSiteId: 'TX-789', poleId: 'WKT-99', zoneSubstation: 'Pyes Pa', feederId: 'F01',
    installationType: 'New', ownership: 'Powerco', removedToStore: 'Waikato Depot', comments: 'Line one\nLine two',
    issued: { voltageHV: '11kV', voltageLV: '400V', connectionTypeHV: 'Cable Box', connectionTypeLV: 'Bushing',
      capacityKVA: '100', phases: 'Three', serialNumber: 'S1', enclosureType: 'Pole Mount', enclosureModel: 'RX-4',
      transformerType: 'Bearer', make: 'ABB', model: 'M1', voltTest: 'PASS', tapSetting: '0', mdiFitted: 'YES',
      ctRatio: '200/5', earthTest1: '3.2', earthTest2: '2.8', totalMEN: '1.5', fuseSizeHV: '100A', fuseSizeLV: '400A' },
    removed: { reasonForRemoval: ['End of Life'] },
  }),

  ZoneSub: withJob({
    substation: 'Pyes Pa Zone Sub', contractorJobCostCode: 'CC-1',
    maintenanceApplies: true, maintenanceEquipmentId: 'EQ-10', maintenanceParentEquipmentId: 'EQ-9',
    maintenanceEquipmentDescription: 'Circuit breaker', maintenanceDescription: 'Replaced contacts.',
    replacementApplies: false,
    additionalItems: [{ installedOrRemoved: 'Installed', equipmentId: 'EQ-11', serialNo: 'S11',
      manufacturerModel: 'ABB M', description: 'New item', drawingRef: 'DRG-1' }],
  }),

  DistPanel: withJob({
    boxTransformerId: 'TX-1', panelManufacturer: 'ABB', panelMaterial: 'Steel', ownership: 'Powerco',
    fuseWays: ['3', '6'],
    slots: [{ full: true, a: false, b: false }, { full: false, a: true, b: true }],
    ways: [{ destination: 'F1', manufacturer: 'ABB', model: 'M', linkFuse: 'Link', openClose: 'Closed',
      fuseSize: '100A', holderRating: '100A', cableDesc: '95mm²' }],
  }),

  Streetlight: withJob({
    nameOfOwner: 'Council', lightPoleId: 'LP-1', gpsRoverFileNo: 'GPS-1', poleManufacturer: 'Goldpine',
    poleMaterial: 'Timber', poleHeight: '9', conductorType: 'Overhead', phases: '1', cableSize: '16', cableMaterial: 'Cu',
    removedLamp: { date: '01/12/26', wattage: '150W', type: 'HPS' },
    installedLamp: { date: '01/12/26', wattage: '40W', type: 'LED' },
    duskMode: 'Dusk / Dawn', plan: PLAN,
  }),

  CableTest: withJob({
    testType: 'Installation', voltageClass: '11kV', feederId: 'F1', cableRoute: 'Feeder 3 to pole 12',
    csaType: 'Copper', csaSize: '185', phases: '3', cores: '3', cables: '1', insulation: 'XLPE', armour: 'Wire',
    rE: '1000', yE: '1000', bE: '1000', rB: '1000', rY: '1000', yB: '1000',
    testMake: 'Megger', testModel: 'MIT1025', testSerial: '123', testVoltage: '5000V', powerSupply: 'Mains',
    phaseR: 'R', phaseY: 'Y', phaseB: 'B', phaseMarkings: 'Red / Yellow / Blue', otherTests: 'None', plan: PLAN,
  }),

  LineFaultIndicator: withJob({
    formId: 'PM3SAT', layout: 'trunk3', masterType: 'pole',
    manufacturer: 'Horstmann', modelName: 'Pole Master', owner: 'Powerco', feederId: 'F1',
    satellites: {
      A: { type: 'Satellite', volt: '11', parts: 'P1', serial: 'S1', battery: 'Rechargeable' },
      B: { type: 'Satellite', volt: '11', parts: 'P2', serial: 'S2', battery: 'Rechargeable' },
      C: { type: 'Satellite', volt: '11', parts: 'P3', serial: 'S3', battery: 'Rechargeable' },
    },
    pm: { poleId: 'WKT-5', partNo: 'PN-5', serial: 'SN-5', power: 'Solar' },
    poles: ['WKT-1', 'WKT-2', 'WKT-3'],
    comments: 'ok',
  }),

  ConductorTension: withJob({
    siteSupervisorName: 'A. Supervisor', irNo: 'IR-1', planPoleA: 'WKT-1', planPoleB: 'WKT-2',
    conductorType: 'ACSR', noPoleChange: true, dateOfTest: '2026-12-01', ambientTemp: '18°C', timeOfTest: '10:30',
    tensionMethod: 'Dynamometer', tension: '2.0kN', clearanceType: 'Access Way', clearanceValue: '5.2m',
    photosIncluded: true, comments: 'Test run ok',
  }),

  LvServiceBox: withJob({
    asBuiltEE: true, installLocation: true,
    boxes: [{ id: 'LVB-1', neutralConnected: true, neutralEarthed: false,
      loop: { rw: true }, volts: { rw: '410', rn: '240' } }],
  }),
}
