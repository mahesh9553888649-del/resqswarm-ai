import type {
  ActivityLogEntry,
  AgentSnapshot,
  DemoRoute,
  FleetVehicle,
  Incident,
  OperatorSettings,
  ReliefOrder,
  ResqSwarmState,
  StockStatus,
  SupplyCategory,
  SupplyItem,
} from '../types/resqswarm';

export const SUPPLY_CATEGORIES: SupplyCategory[] = [
  'Drinking Water',
  'Food Packets',
  'Medical Kits',
  'First-Aid Supplies',
  'Blankets',
  'Essential Medicines',
];

export const WAREHOUSE_LOCATIONS = [
  'Rajampet Central Relief Depot',
  'Annamayya District Medical Store',
  'Kadapa Regional Reserve Warehouse',
];

export const DEMO_DESTINATIONS = [
  'Cheyyeru Basin / Nandalur',
  'Rajampet Town Lowlands',
  'Pullampeta Mandal',
  'Chitvel Rural Sector',
  'Railway Koduru East',
];

export function getStockStatus(item: Pick<SupplyItem, 'availableQuantity' | 'reorderLevel'>): StockStatus {
  if (item.availableQuantity <= 0) return 'Out of Stock';
  if (item.availableQuantity <= item.reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export const MAP_NODES: Record<string, { x: number; y: number; kind: 'warehouse' | 'zone' | 'junction'; label: string }> = {
  'Kadapa Regional Reserve Warehouse': { x: 110, y: 80, kind: 'warehouse', label: 'Kadapa Warehouse' },
  'Rajampet Central Relief Depot': { x: 350, y: 175, kind: 'warehouse', label: 'Rajampet Main Depot' },
  'Annamayya District Medical Store': { x: 255, y: 245, kind: 'warehouse', label: 'Annamayya Med Store' },
  'Cheyyeru Basin / Nandalur': { x: 240, y: 105, kind: 'zone', label: 'Cheyyeru / Nandalur' },
  'Rajampet Town Lowlands': { x: 405, y: 225, kind: 'zone', label: 'Rajampet Low Areas' },
  'Pullampeta Mandal': { x: 485, y: 270, kind: 'zone', label: 'Pullampeta' },
  'Chitvel Rural Sector': { x: 565, y: 155, kind: 'zone', label: 'Chitvel Villages' },
  'Railway Koduru East': { x: 615, y: 315, kind: 'zone', label: 'Koduru East' },
};

export const VEHICLE_MAP_POSITIONS: Record<string, { x: number; y: number }> = {
  'Rajampet Main Depot (Sample)': { x: 322, y: 196 },
  'Nandalur Yard (Sample)': { x: 212, y: 128 },
  'Annamayya Medical Store (Sample)': { x: 228, y: 266 },
  'Kadapa Warehouse (Sample)': { x: 138, y: 102 },
  'NH-716 Rajampet Bypass (Sample)': { x: 300, y: 132 },
  'Rajampet Repair Garage (Sample)': { x: 378, y: 150 },
};

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface EmergencyShelter {
  id: string;
  name: string;
  area: string;
  position: GeoPoint;
  capacityPeople: number;
  currentOccupancy: number;
  status: 'Open (Demo)' | 'Standby (Demo)';
  notes: string;
}

export interface KeyDistrictPlace {
  id: string;
  name: string;
  subtitle: string;
  category: 'town' | 'river' | 'warehouse' | 'area';
  position: GeoPoint;
  description: string;
}

/**
 * Geographic coordinates for Rajampet / Annamayya & Kadapa region, Andhra Pradesh, India.
 * Emergency incidents, vehicle spots, shelters, and route statuses are DEMO DATA.
 */
export const DEFAULT_MAP_CENTER: GeoPoint = { lat: 14.215, lng: 79.145 };
export const DEFAULT_MAP_ZOOM = 11;

export const WAREHOUSE_GEO_POSITIONS: Record<string, { position: GeoPoint; shortName: string; address: string }> = {
  'Rajampet Central Relief Depot': {
    position: { lat: 14.1992, lng: 79.1635 },
    shortName: 'Rajampet Central Depot',
    address: 'NH-716 Main Road, Rajampet, Annamayya District, AP (DEMO DATA)',
  },
  'Annamayya District Medical Store': {
    position: { lat: 14.1865, lng: 79.1462 },
    shortName: 'Annamayya Medical Store',
    address: 'Hospital Road, Rajampet West, Annamayya District, AP (DEMO DATA)',
  },
  'Kadapa Regional Reserve Warehouse': {
    position: { lat: 14.4673, lng: 78.8242 },
    shortName: 'Kadapa Reserve Warehouse',
    address: 'Industrial Estate Bypass, Kadapa, Andhra Pradesh (DEMO DATA)',
  },
};

export const ZONE_GEO_POSITIONS: Record<string, { position: GeoPoint; shortName: string; areaLabel: string }> = {
  'Cheyyeru Basin / Nandalur': {
    position: { lat: 14.2655, lng: 79.1245 },
    shortName: 'Cheyyeru Basin / Nandalur',
    areaLabel: 'Nandalur & Cheyyeru River Basin, Annamayya District',
  },
  'Rajampet Town Lowlands': {
    position: { lat: 14.1948, lng: 79.1565 },
    shortName: 'Rajampet Town',
    areaLabel: 'Rajampet Town Lowlands & Ward 4, Annamayya District',
  },
  'Pullampeta Mandal': {
    position: { lat: 14.1192, lng: 79.2115 },
    shortName: 'Pullampeta Mandal',
    areaLabel: 'Pullampeta Mandal, Annamayya District',
  },
  'Chitvel Rural Sector': {
    position: { lat: 14.1708, lng: 79.3322 },
    shortName: 'Chitvel Rural Sector',
    areaLabel: 'Chitvel Hills & Rural Villages, Annamayya District',
  },
  'Railway Koduru East': {
    position: { lat: 13.9548, lng: 79.3545 },
    shortName: 'Railway Koduru East',
    areaLabel: 'Railway Koduru East Sector, Annamayya District',
  },
};

export const KEY_DISTRICT_PLACES: KeyDistrictPlace[] = [
  {
    id: 'LOC-RAJAMPET',
    name: 'Rajampet',
    subtitle: 'District Relief Command Town',
    category: 'town',
    position: { lat: 14.1954, lng: 79.1583 },
    description: 'Main coordination town for Rajampet Central Relief Depot and Annamayya Medical Store (DEMO DATA).',
  },
  {
    id: 'LOC-NANDALUR',
    name: 'Nandalur',
    subtitle: 'Cheyyeru Basin Relief Hub',
    category: 'town',
    position: { lat: 14.2708, lng: 79.1186 },
    description: 'Town north-west of Rajampet along NH-716, supporting flood relief shelters near Cheyyeru Basin (DEMO DATA).',
  },
  {
    id: 'LOC-CHEYYERU',
    name: 'Cheyyeru Basin',
    subtitle: 'Flood-Prone River Basin Area',
    category: 'river',
    position: { lat: 14.2590, lng: 79.1340 },
    description: 'Cheyyeru river valley between Rajampet and Nandalur monitored for seasonal flash flood exercises (DEMO DATA).',
  },
];

export const EMERGENCY_SHELTERS: EmergencyShelter[] = [
  {
    id: 'SHL-01',
    name: 'Nandalur Govt School Shelter',
    area: 'Cheyyeru Basin / Nandalur',
    position: { lat: 14.2742, lng: 79.1152 },
    capacityPeople: 450,
    currentOccupancy: 310,
    status: 'Open (Demo)',
    notes: 'Receiving families from Cheyyeru Basin low-lying villages. Drinking water and blankets requested (DEMO DATA).',
  },
  {
    id: 'SHL-02',
    name: 'Rajampet ZP High School Shelter',
    area: 'Rajampet Town Lowlands',
    position: { lat: 14.1916, lng: 79.1628 },
    capacityPeople: 320,
    currentOccupancy: 95,
    status: 'Open (Demo)',
    notes: 'Town safe shelter supporting Ward 4 residents with basic first-aid and drinking water (DEMO DATA).',
  },
  {
    id: 'SHL-03',
    name: 'Pullampeta Community Hall Shelter',
    area: 'Pullampeta Mandal',
    position: { lat: 14.1228, lng: 79.2084 },
    capacityPeople: 260,
    currentOccupancy: 140,
    status: 'Open (Demo)',
    notes: 'Emergency shelter for families affected by strong winds and power outage in Pullampeta (DEMO DATA).',
  },
  {
    id: 'SHL-04',
    name: 'Koduru East Relief Camp',
    area: 'Railway Koduru East',
    position: { lat: 13.9592, lng: 79.3502 },
    capacityPeople: 300,
    currentOccupancy: 185,
    status: 'Open (Demo)',
    notes: 'Temporary safe camp for residents moved from low-lying areas east of Railway Koduru (DEMO DATA).',
  },
];

export const VEHICLE_GEO_POSITIONS: Record<string, GeoPoint> = {
  'Rajampet Main Depot (Sample)': { lat: 14.2022, lng: 79.1672 },
  'Nandalur Yard (Sample)': { lat: 14.2675, lng: 79.1125 },
  'Annamayya Medical Store (Sample)': { lat: 14.1838, lng: 79.1422 },
  'Kadapa Warehouse (Sample)': { lat: 14.4625, lng: 78.8310 },
  'NH-716 Rajampet Bypass (Sample)': { lat: 14.2315, lng: 79.1445 },
  'Rajampet Repair Garage (Sample)': { lat: 14.1912, lng: 79.1708 },
};

export const DEMO_ROUTE_GEO_PATHS: Record<string, GeoPoint[]> = {
  'RTE-01': [
    { lat: 14.1992, lng: 79.1635 },
    { lat: 14.2185, lng: 79.1520 },
    { lat: 14.2420, lng: 79.1395 },
    { lat: 14.2655, lng: 79.1245 },
  ],
  'RTE-02': [
    { lat: 14.1992, lng: 79.1635 },
    { lat: 14.2220, lng: 79.1380 },
    { lat: 14.2485, lng: 79.1260 },
    { lat: 14.2655, lng: 79.1245 },
  ],
  'RTE-03': [
    { lat: 14.4673, lng: 78.8242 },
    { lat: 14.4120, lng: 78.9210 },
    { lat: 14.3440, lng: 79.0290 },
    { lat: 14.2655, lng: 79.1245 },
  ],
  'RTE-04': [
    { lat: 14.1992, lng: 79.1635 },
    { lat: 14.1975, lng: 79.1605 },
    { lat: 14.1948, lng: 79.1565 },
  ],
  'RTE-05': [
    { lat: 14.1992, lng: 79.1635 },
    { lat: 14.1620, lng: 79.1840 },
    { lat: 14.1390, lng: 79.1985 },
    { lat: 14.1192, lng: 79.2115 },
  ],
  'RTE-06': [
    { lat: 14.1865, lng: 79.1462 },
    { lat: 14.1510, lng: 79.1695 },
    { lat: 14.1305, lng: 79.1920 },
    { lat: 14.1192, lng: 79.2115 },
  ],
  'RTE-07': [
    { lat: 14.1992, lng: 79.1635 },
    { lat: 14.1915, lng: 79.2260 },
    { lat: 14.1810, lng: 79.2840 },
    { lat: 14.1708, lng: 79.3322 },
  ],
  'RTE-08': [
    { lat: 14.1992, lng: 79.1635 },
    { lat: 14.1192, lng: 79.2115 },
    { lat: 14.0380, lng: 79.2850 },
    { lat: 13.9548, lng: 79.3545 },
  ],
};

export function createInitialDemoState(): ResqSwarmState {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  const incidents: Incident[] = [
    {
      id: 'INC-101',
      name: 'Cheyyeru River Flash Flood',
      type: 'Flood',
      severity: 'Critical',
      location: 'Cheyyeru Basin / Nandalur',
      affectedPeople: 1450,
      requiredSupplies: [
        { itemName: 'Drinking Water', quantity: 220, unit: '20L Cans' },
        { itemName: 'Food Packets', quantity: 400, unit: 'Packets' },
        { itemName: 'Medical Kits', quantity: 25, unit: 'Kits' },
        { itemName: 'Blankets', quantity: 120, unit: 'Units' },
      ],
      description:
        'Heavy night rain caused water levels to rise fast near Nandalur and nearby Rajampet villages. Three local schools are now open as safe shelters.',
      status: 'Active',
      createdAt: minsAgo(48),
      isDemoData: true,
    },
    {
      id: 'INC-102',
      name: 'Pullampeta Strong Winds & Power Cut',
      type: 'Cyclone',
      severity: 'High',
      location: 'Pullampeta Mandal',
      affectedPeople: 680,
      requiredSupplies: [
        { itemName: 'Food Packets', quantity: 200, unit: 'Packets' },
        { itemName: 'Essential Medicines', quantity: 40, unit: 'Packs' },
        { itemName: 'First-Aid Supplies', quantity: 12, unit: 'Boxes' },
      ],
      description:
        'Strong winds damaged power lines and roofs in four areas of Pullampeta. The local health clinic asked for extra medicines and dry food.',
      status: 'Responding',
      createdAt: minsAgo(135),
      isDemoData: true,
    },
    {
      id: 'INC-103',
      name: 'Koduru Water Tank Leak Warning',
      type: 'Flood',
      severity: 'High',
      location: 'Railway Koduru East',
      affectedPeople: 520,
      requiredSupplies: [
        { itemName: 'Drinking Water', quantity: 140, unit: '20L Cans' },
        { itemName: 'Food Packets', quantity: 250, unit: 'Packets' },
        { itemName: 'Blankets', quantity: 90, unit: 'Units' },
      ],
      description:
        'Families in low-lying areas east of Koduru moved to safer ground after a small water leak was spotted in the local tank wall.',
      status: 'Active',
      createdAt: minsAgo(190),
      isDemoData: true,
    },
    {
      id: 'INC-104',
      name: 'Chitvel Dry Grass Fire',
      type: 'Fire',
      severity: 'Medium',
      location: 'Chitvel Rural Sector',
      affectedPeople: 210,
      requiredSupplies: [
        { itemName: 'First-Aid Supplies', quantity: 15, unit: 'Boxes' },
        { itemName: 'Drinking Water', quantity: 80, unit: '20L Cans' },
        { itemName: 'Medical Kits', quantity: 10, unit: 'Kits' },
      ],
      description:
        'A grass fire near the Chitvel hills is sending smoke toward two small villages. Fire trucks are on site, and first-aid boxes are needed.',
      status: 'Active',
      createdAt: minsAgo(265),
      isDemoData: true,
    },
    {
      id: 'INC-105',
      name: 'Rajampet Ward 4 Small Earth Tremor',
      type: 'Earthquake',
      severity: 'Low',
      location: 'Rajampet Town Lowlands',
      affectedPeople: 95,
      requiredSupplies: [
        { itemName: 'First-Aid Supplies', quantity: 8, unit: 'Boxes' },
        { itemName: 'Drinking Water', quantity: 40, unit: '20L Cans' },
      ],
      description:
        'A light tremor was felt near the Old Bus Stand area. Engineers checked all buildings and confirmed they are safe.',
      status: 'Contained',
      createdAt: minsAgo(420),
      isDemoData: true,
    },
  ];

  const inventory: SupplyItem[] = [
    {
      id: 'SUP-01',
      itemName: 'Drinking Water (20L Sealed Cans)',
      category: 'Drinking Water',
      availableQuantity: 1250,
      reorderLevel: 300,
      unit: '20L Cans',
      supplierName: 'Rayalaseema Aqua Supply',
      warehouseLocation: 'Rajampet Central Relief Depot',
      updatedAt: minsAgo(32),
    },
    {
      id: 'SUP-02',
      itemName: 'Food Packets (Ready-to-Eat Meals)',
      category: 'Food Packets',
      availableQuantity: 2400,
      reorderLevel: 600,
      unit: 'Packets',
      supplierName: 'Andhra Civil Supplies Corp',
      warehouseLocation: 'Rajampet Central Relief Depot',
      updatedAt: minsAgo(40),
    },
    {
      id: 'SUP-03',
      itemName: 'Medical Kits (Emergency Care)',
      category: 'Medical Kits',
      availableQuantity: 180,
      reorderLevel: 50,
      unit: 'Kits',
      supplierName: 'APMSIDC Medical Store',
      warehouseLocation: 'Annamayya District Medical Store',
      updatedAt: minsAgo(55),
    },
    {
      id: 'SUP-04',
      itemName: 'First-Aid Supplies (Basic Boxes)',
      category: 'First-Aid Supplies',
      availableQuantity: 42,
      reorderLevel: 60,
      unit: 'Boxes',
      supplierName: 'Deccan MedCare Supply',
      warehouseLocation: 'Rajampet Central Relief Depot',
      updatedAt: minsAgo(18),
    },
    {
      id: 'SUP-05',
      itemName: 'Blankets (Warm All-Weather)',
      category: 'Blankets',
      availableQuantity: 640,
      reorderLevel: 200,
      unit: 'Units',
      supplierName: 'Kadapa Textile Relief Co-op',
      warehouseLocation: 'Kadapa Regional Reserve Warehouse',
      updatedAt: minsAgo(75),
    },
    {
      id: 'SUP-06',
      itemName: 'Essential Medicines (ORS & Basic Care)',
      category: 'Essential Medicines',
      availableQuantity: 290,
      reorderLevel: 100,
      unit: 'Packs',
      supplierName: 'APMSIDC Medical Store',
      warehouseLocation: 'Annamayya District Medical Store',
      updatedAt: minsAgo(45),
    },
    {
      id: 'SUP-07',
      itemName: 'Drinking Water (1L Bottle Cases)',
      category: 'Drinking Water',
      availableQuantity: 85,
      reorderLevel: 120,
      unit: 'Cases',
      supplierName: 'Tirupati Relief Bottlers',
      warehouseLocation: 'Kadapa Regional Reserve Warehouse',
      updatedAt: minsAgo(90),
    },
  ];

  const fleet: FleetVehicle[] = [
    {
      id: 'VEH-01',
      vehicleCode: 'AP-39-RS-101',
      vehicleType: 'Large Supply Truck',
      driverName: 'Srinivas Rao',
      currentLocation: 'Rajampet Main Depot (Sample)',
      capacityKg: 5000,
      status: 'Available',
      assignedOrderId: null,
    },
    {
      id: 'VEH-02',
      vehicleCode: 'AP-39-RS-102',
      vehicleType: '4x4 Flood Rescue Truck',
      driverName: 'Lakshmi Narayana',
      currentLocation: 'Nandalur Yard (Sample)',
      capacityKg: 3200,
      status: 'Available',
      assignedOrderId: null,
    },
    {
      id: 'VEH-03',
      vehicleCode: 'AP-39-RS-103',
      vehicleType: 'Cooling Medical Van',
      driverName: 'Padmavathi Devi',
      currentLocation: 'Annamayya Medical Store (Sample)',
      capacityKg: 1800,
      status: 'Assigned',
      assignedOrderId: 'ORD-201',
    },
    {
      id: 'VEH-04',
      vehicleCode: 'AP-39-RS-104',
      vehicleType: 'Drinking Water Tanker',
      driverName: 'Venkata Subbaiah',
      currentLocation: 'Kadapa Warehouse (Sample)',
      capacityKg: 6000,
      status: 'Available',
      assignedOrderId: null,
    },
    {
      id: 'VEH-05',
      vehicleCode: 'AP-39-RS-105',
      vehicleType: 'Fast Utility Pickup',
      driverName: 'Imran Khan',
      currentLocation: 'NH-716 Rajampet Bypass (Sample)',
      capacityKg: 1400,
      status: 'In Transit',
      assignedOrderId: 'ORD-202',
    },
    {
      id: 'VEH-06',
      vehicleCode: 'AP-39-RS-106',
      vehicleType: 'Medium Delivery Van',
      driverName: 'Ramesh Babu',
      currentLocation: 'Rajampet Repair Garage (Sample)',
      capacityKg: 2500,
      status: 'Maintenance',
      assignedOrderId: null,
    },
  ];

  const routes: DemoRoute[] = [
    {
      id: 'RTE-01',
      name: 'NH-716 High Road (Rajampet to Nandalur)',
      originWarehouse: 'Rajampet Central Relief Depot',
      destination: 'Cheyyeru Basin / Nandalur',
      distanceKm: 18.4,
      estimatedTimeMin: 26,
      hazardStatus: 'Safe',
      hazardNotes: 'Sample check: Main highway is dry and wide enough for big supply trucks.',
      corridorPoints: [
        [350, 175],
        [315, 138],
        [240, 105],
      ],
    },
    {
      id: 'RTE-02',
      name: 'Cheyyeru Low Bridge Road (Rajampet to Nandalur)',
      originWarehouse: 'Rajampet Central Relief Depot',
      destination: 'Cheyyeru Basin / Nandalur',
      distanceKm: 12.1,
      estimatedTimeMin: 45,
      hazardStatus: 'Blocked',
      hazardNotes: 'Sample check: Low bridge is shown as flooded in this test. Do not use this road.',
      corridorPoints: [
        [350, 175],
        [285, 162],
        [240, 105],
      ],
    },
    {
      id: 'RTE-03',
      name: 'Kadapa Highway South (Kadapa Warehouse to Nandalur)',
      originWarehouse: 'Kadapa Regional Reserve Warehouse',
      destination: 'Cheyyeru Basin / Nandalur',
      distanceKm: 39.5,
      estimatedTimeMin: 52,
      hazardStatus: 'Safe',
      hazardNotes: 'Sample check: Clear main road from the northern warehouse straight to Nandalur.',
      corridorPoints: [
        [110, 80],
        [175, 92],
        [240, 105],
      ],
    },
    {
      id: 'RTE-04',
      name: 'Rajampet Ring Road (Main Depot to Low Areas)',
      originWarehouse: 'Rajampet Central Relief Depot',
      destination: 'Rajampet Town Lowlands',
      distanceKm: 7.2,
      estimatedTimeMin: 15,
      hazardStatus: 'Safe',
      hazardNotes: 'Sample check: Town ring road is open with light rain puddles near the south market.',
      corridorPoints: [
        [350, 175],
        [385, 198],
        [405, 225],
      ],
    },
    {
      id: 'RTE-05',
      name: 'NH-716 South Road (Main Depot to Pullampeta)',
      originWarehouse: 'Rajampet Central Relief Depot',
      destination: 'Pullampeta Mandal',
      distanceKm: 16.8,
      estimatedTimeMin: 28,
      hazardStatus: 'Caution',
      hazardNotes: 'Sample check: Fallen branches left one lane narrow near km 11. Drive slowly.',
      corridorPoints: [
        [350, 175],
        [430, 215],
        [485, 270],
      ],
    },
    {
      id: 'RTE-06',
      name: 'Medical Store Direct Road (Medical Store to Pullampeta)',
      originWarehouse: 'Annamayya District Medical Store',
      destination: 'Pullampeta Mandal',
      distanceKm: 24.5,
      estimatedTimeMin: 36,
      hazardStatus: 'Safe',
      hazardNotes: 'Sample check: Clear village road that avoids busy town traffic.',
      corridorPoints: [
        [255, 245],
        [370, 278],
        [485, 270],
      ],
    },
    {
      id: 'RTE-07',
      name: 'Chitvel Hill Road (Main Depot to Chitvel)',
      originWarehouse: 'Rajampet Central Relief Depot',
      destination: 'Chitvel Rural Sector',
      distanceKm: 31.2,
      estimatedTimeMin: 46,
      hazardStatus: 'Caution',
      hazardNotes: 'Sample check: Light smoke near the hills lowers visibility. Drive with headlights on.',
      corridorPoints: [
        [350, 175],
        [460, 148],
        [565, 155],
      ],
    },
    {
      id: 'RTE-08',
      name: 'NH-716 Main Road (Main Depot to Koduru East)',
      originWarehouse: 'Rajampet Central Relief Depot',
      destination: 'Railway Koduru East',
      distanceKm: 34.6,
      estimatedTimeMin: 49,
      hazardStatus: 'Safe',
      hazardNotes: 'Sample check: Main highway is open all the way to the Koduru East shelter school.',
      corridorPoints: [
        [350, 175],
        [490, 245],
        [615, 315],
      ],
    },
  ];

  const orders: ReliefOrder[] = [
    {
      id: 'ORD-201',
      incidentId: 'INC-102',
      incidentName: 'Pullampeta Strong Winds & Power Cut',
      destination: 'Pullampeta Mandal',
      supplies: [
        { supplyId: 'SUP-06', itemName: 'Essential Medicines (ORS & Basic Care)', quantity: 40, unit: 'Packs' },
        { supplyId: 'SUP-04', itemName: 'First-Aid Supplies (Basic Boxes)', quantity: 12, unit: 'Boxes' },
      ],
      vehicleId: 'VEH-03',
      vehicleCode: 'AP-39-RS-103',
      routeId: 'RTE-06',
      routeName: 'Medical Store Direct Road (Medical Store to Pullampeta)',
      priority: 'High',
      status: 'Assigned',
      createdAt: minsAgo(82),
      updatedAt: minsAgo(70),
      statusHistory: [
        { status: 'Pending', timestamp: minsAgo(82) },
        { status: 'Assigned', timestamp: minsAgo(70) },
      ],
      notes: 'Medicines are packed in the cooling van and ready to leave.',
    },
    {
      id: 'ORD-202',
      incidentId: 'INC-101',
      incidentName: 'Cheyyeru River Flash Flood',
      destination: 'Cheyyeru Basin / Nandalur',
      supplies: [
        { supplyId: 'SUP-03', itemName: 'Medical Kits (Emergency Care)', quantity: 15, unit: 'Kits' },
        { supplyId: 'SUP-01', itemName: 'Drinking Water (20L Sealed Cans)', quantity: 60, unit: '20L Cans' },
      ],
      vehicleId: 'VEH-05',
      vehicleCode: 'AP-39-RS-105',
      routeId: 'RTE-01',
      routeName: 'NH-716 High Road (Rajampet to Nandalur)',
      priority: 'Critical',
      status: 'In Transit',
      createdAt: minsAgo(38),
      updatedAt: minsAgo(16),
      statusHistory: [
        { status: 'Pending', timestamp: minsAgo(38) },
        { status: 'Assigned', timestamp: minsAgo(34) },
        { status: 'In Transit', timestamp: minsAgo(16) },
      ],
      notes: 'First quick pickup truck sent ahead with water and medical kits.',
    },
    {
      id: 'ORD-203',
      incidentId: 'INC-105',
      incidentName: 'Rajampet Ward 4 Small Earth Tremor',
      destination: 'Rajampet Town Lowlands',
      supplies: [
        { supplyId: 'SUP-04', itemName: 'First-Aid Supplies (Basic Boxes)', quantity: 8, unit: 'Boxes' },
        { supplyId: 'SUP-01', itemName: 'Drinking Water (20L Sealed Cans)', quantity: 40, unit: '20L Cans' },
      ],
      vehicleId: 'VEH-01',
      vehicleCode: 'AP-39-RS-101',
      routeId: 'RTE-04',
      routeName: 'Rajampet Ring Road (Main Depot to Low Areas)',
      priority: 'Low',
      status: 'Delivered',
      createdAt: minsAgo(360),
      updatedAt: minsAgo(290),
      statusHistory: [
        { status: 'Pending', timestamp: minsAgo(360) },
        { status: 'Assigned', timestamp: minsAgo(348) },
        { status: 'In Transit', timestamp: minsAgo(325) },
        { status: 'Delivered', timestamp: minsAgo(290) },
      ],
      notes: 'Dropped off and signed for by the Ward 4 local helper.',
    },
  ];

  const agents: AgentSnapshot[] = [
    {
      role: 'Emergency Monitoring Agent',
      shortDesc: 'Checks how urgent an emergency is and how many people need help.',
      status: 'Completed',
      taskPerformed: 'Checked INC-101 (Cheyyeru River Flash Flood)',
      result: 'Confirmed Critical urgency for 1,450 people. Quick delivery needed.',
      timestamp: minsAgo(38),
    },
    {
      role: 'Supply Management Agent',
      shortDesc: 'Checks warehouse stock to make sure enough supplies are ready.',
      status: 'Warning',
      taskPerformed: 'Checked supplies across all 3 warehouses',
      result: 'First-Aid Boxes (42 left) and 1L Water Cases (85 left) are running low.',
      timestamp: minsAgo(18),
    },
    {
      role: 'Route Planning Agent',
      shortDesc: 'Checks sample roads to find the safest and fastest way to deliver.',
      status: 'Completed',
      taskPerformed: 'Checked roads from Rajampet to Nandalur',
      result: 'NH-716 High Road is safe (about 26 min). Cheyyeru Low Bridge is blocked.',
      timestamp: minsAgo(36),
    },
    {
      role: 'Fleet Coordination Agent',
      shortDesc: 'Picks a ready vehicle that can carry the weight of the supplies.',
      status: 'Completed',
      taskPerformed: 'Picked AP-39-RS-105 for quick delivery ORD-202',
      result: '3 of 6 vehicles are ready right now for new deliveries.',
      timestamp: minsAgo(35),
    },
    {
      role: 'Central Coordination Agent',
      shortDesc: 'Brings all checks together and creates the final delivery plan.',
      status: 'Completed',
      taskPerformed: 'Planned quick delivery ORD-202 for Cheyyeru Basin',
      result: 'Ready to run a full response test whenever you click Test Emergency Response.',
      timestamp: minsAgo(34),
    },
  ];

  const activityLog: ActivityLogEntry[] = [
    {
      id: 'LOG-001',
      agentName: 'Central Coordination Agent',
      activityType: 'Dispatch',
      action: 'Approved delivery ORD-202 for Cheyyeru Basin',
      referenceId: 'ORD-202',
      result: 'Sent vehicle AP-39-RS-105 along NH-716 High Road (about 26 min).',
      timestamp: minsAgo(34),
      status: 'Success',
    },
    {
      id: 'LOG-002',
      agentName: 'Supply Management Agent',
      activityType: 'Inventory',
      action: 'Flagged item running low',
      referenceId: 'SUP-04',
      result: 'First-Aid Boxes at Rajampet Main Depot dropped to 42 boxes (safe minimum is 60).',
      timestamp: minsAgo(18),
      status: 'Warning',
    },
    {
      id: 'LOG-003',
      agentName: 'Route Planning Agent',
      activityType: 'Routing',
      action: 'Marked Cheyyeru Low Bridge as blocked (sample check)',
      referenceId: 'RTE-02',
      result: 'Moved Nandalur deliveries to NH-716 High Road (RTE-01) instead.',
      timestamp: minsAgo(36),
      status: 'Warning',
    },
    {
      id: 'LOG-004',
      agentName: 'Emergency Monitoring Agent',
      activityType: 'Monitoring',
      action: 'Checked new Flood emergency INC-101',
      referenceId: 'INC-101',
      result: '1,450 people need help in Cheyyeru Basin / Nandalur.',
      timestamp: minsAgo(48),
      status: 'Success',
    },
    {
      id: 'LOG-005',
      agentName: 'Fleet Coordination Agent',
      activityType: 'Fleet',
      action: 'Assigned Cooling Medical Van AP-39-RS-103',
      referenceId: 'ORD-201',
      result: 'Van is ready at Annamayya Medical Store for Pullampeta delivery.',
      timestamp: minsAgo(82),
      status: 'Success',
    },
  ];

  const settings: OperatorSettings = {
    officerName: 'Ananya Reddy',
    officerRole: 'Emergency Coordinator',
    commandDesk: 'RESQSWARM Control Room · Rajampet',
    simulationStepDelayMs: 650,
    showDemoBanner: true,
  };

  return {
    incidents,
    inventory,
    fleet,
    routes,
    orders,
    agents,
    activityLog,
    settings,
    readNotificationIds: [],
    lastSimulationRun: null,
  };
}
