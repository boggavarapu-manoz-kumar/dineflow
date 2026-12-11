export interface StoryboardScene {
  scene: string;
  title: string;
  duration: string;
  summary: string;
  beats: string[];
}

export interface WorkflowStep {
  number: string;
  id: 'scan' | 'menu' | 'order' | 'team';
  label: string;
  title: string;
  description: string;
  highlights: string[];
}

export interface ShowcaseView {
  id: 'guest' | 'orders' | 'kitchen' | 'staff';
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  capabilities: string[];
}

export const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
  { label: 'For restaurants', href: '#for-restaurants' },
];

export const HERO_STORYBOARD_SCENES: StoryboardScene[] = [
  {
    scene: 'Scene 01',
    title: 'The restaurant experience',
    duration: '0:00 – 0:06',
    summary: 'Guests seated in a warm, well-designed restaurant with a matte-black QR code standee naturally integrated at the table.',
    beats: ['Warm dining room ambiance', 'Seated guests', 'Table QR standee in natural frame'],
  },
  {
    scene: 'Scene 02',
    title: 'QR ordering',
    duration: '0:06 – 0:13',
    summary: 'A guest scans the table QR code and transitions cleanly into DineFlow’s browser-native guest entry with name and mobile number.',
    beats: ['Standard camera QR scan', 'No app download', 'Name & mobile guest check-in'],
  },
  {
    scene: 'Scene 03',
    title: 'Digital menu',
    duration: '0:13 – 0:22',
    summary: 'Restaurant identity, categorized dishes, close-up food photography, item details, portion variants, and add-ons.',
    beats: ['Restaurant header & categories', 'Food photography & details', 'Variants and add-ons'],
  },
  {
    scene: 'Scene 04',
    title: 'Cart and ordering',
    duration: '0:22 – 0:29',
    summary: 'The guest reviews selected food items, adds special preparation notes, checks totals, and places the order from the table.',
    beats: ['Itemized cart review', 'Special kitchen notes', 'One-tap order submission'],
  },
  {
    scene: 'Scene 05',
    title: 'Restaurant management',
    duration: '0:29 – 0:36',
    summary: 'The order enters the restaurant’s live order management queue where floor staff view table details and accept it.',
    beats: ['Instant table order arrival', 'Clear item & note visibility', 'Floor acceptance'],
  },
  {
    scene: 'Scene 06',
    title: 'Kitchen workflow',
    duration: '0:36 – 0:43',
    summary: 'Kitchen staff receive the structured digital ticket on the KDS and update preparation status from Preparing to Ready.',
    beats: ['Structured KDS ticket', 'Start Preparing action', 'Mark Ready status update'],
  },
  {
    scene: 'Scene 07',
    title: 'Guest experience',
    duration: '0:43 – 0:50',
    summary: 'The customer sees live order progress on their phone as the waiter delivers the freshly prepared meal to the table.',
    beats: ['Live guest progress update', 'Timely waiter service', 'Hot food delivered to table'],
  },
  {
    scene: 'Scene 08',
    title: 'Brand ending',
    duration: '0:50 – 0:55',
    summary: 'DineFlow logo resolves on espresso near-black with the closing message: “Better ordering. Smarter restaurant operations.”',
    beats: ['DineFlow brand mark', 'Better ordering. Smarter restaurant operations.'],
  },
];

export const HOW_IT_WORKS_STEPS: WorkflowStep[] = [
  {
    number: '01',
    id: 'scan',
    label: 'Table Arrival',
    title: 'Scan the table QR code',
    description:
      'Every table carries a unique, signed QR code. Guests scan with their standard phone camera and enter their name and mobile number—no app download or password required.',
    highlights: ['Works in any mobile browser', 'Table number detected automatically', 'Quick guest check-in'],
  },
  {
    number: '02',
    id: 'menu',
    label: 'Digital Menu',
    title: 'Explore the digital menu',
    description:
      'Guests browse structured categories, clear dish descriptions, dietary markers, portion variants, and add-ons with live branch pricing and availability.',
    highlights: ['Category & dietary filtering', 'Variants, sizes, and add-ons', 'Real-time out-of-stock updates'],
  },
  {
    number: '03',
    id: 'order',
    label: 'Guest Checkout',
    title: 'Place the order',
    description:
      'Diners review their selected dishes, add kitchen notes, verify itemized totals, and submit their order straight from the table without waiting to flag down staff.',
    highlights: ['Clear itemized summary', 'Special preparation notes', 'Instant order confirmation'],
  },
  {
    number: '04',
    id: 'team',
    label: 'Floor & Kitchen',
    title: 'Let the restaurant team handle the rest',
    description:
      'Waiters receive immediate table alerts, kitchen teams see structured cooking tickets, and guests follow preparation progress until dishes arrive at the table.',
    highlights: ['Live waiter floor queue', 'Structured kitchen display', 'Real-time guest order tracking'],
  },
];

export const PRODUCT_SHOWCASE_VIEWS: ShowcaseView[] = [
  {
    id: 'guest',
    label: 'Guest Ordering',
    eyebrow: 'Table-Side Experience',
    title: 'Effortless mobile ordering built for hotel dining rooms and restaurants',
    description:
      'From QR scan to cart review, guests get a calm, fast mobile interface that reflects your exact menu structure, variants, and pricing.',
    capabilities: [
      'Signed table QR session with name and mobile entry',
      'Live categories, dish variants, add-ons, and dietary labels',
      'Transparent cart summary and live order status tracking',
    ],
  },
  {
    id: 'orders',
    label: 'Order Management',
    eyebrow: 'Restaurant Operations',
    title: 'Every active table order in one structured, real-time feed',
    description:
      'Replace handwritten pads and verbal relay with a synchronized order ledger that tracks every ticket from placement to service.',
    capabilities: [
      'Instant arrival of table orders with item quantities and notes',
      'Clear status progression: Placed, Accepted, Preparing, Ready, Served',
      'Tenant-isolated and branch-scoped operational access',
    ],
  },
  {
    id: 'kitchen',
    label: 'Kitchen Operations',
    eyebrow: 'Kitchen Display System',
    title: 'High-contrast digital tickets built for busy pass and prep stations',
    description:
      'Chefs see accepted tickets immediately with table numbers, quantities, modifiers, and elapsed time—updating readiness in a single tap.',
    capabilities: [
      'Dedicated dark-mode ticket rail designed for tablet and desktop screens',
      'One-tap Start Preparing and Mark Ready workflow actions',
      'Role-scoped view keeping billing and admin controls separate',
    ],
  },
  {
    id: 'staff',
    label: 'Staff Coordination',
    eyebrow: 'Waiter & Floor Sync',
    title: 'Keep waiters, kitchen pass, and billing desk aligned without friction',
    description:
      'When the kitchen marks an order ready, floor staff know immediately—reducing cold food, missed tables, and manual check-ins.',
    capabilities: [
      'Mobile-first waiter floor view with live WebSocket updates',
      'Clear readiness signals for timely table-side delivery',
      'Connected billing and counter cash-collection workflow',
    ],
  },
];

export const PRODUCT_BENEFITS = [
  {
    index: '01',
    label: 'Guest Speed',
    title: 'Faster guest ordering',
    description:
      'Seated diners begin browsing and ordering the moment they arrive instead of waiting for printed menus or a free server during peak hours.',
  },
  {
    index: '02',
    label: 'Accuracy',
    title: 'Less manual order-taking',
    description:
      'Guests select their own variants, add-ons, and special notes directly, cutting down transcription mistakes between table and kitchen.',
  },
  {
    index: '03',
    label: 'Transparency',
    title: 'Better order visibility',
    description:
      'Diners, waiters, and kitchen teams share one live view of every order status—from placement and cooking to table delivery.',
  },
  {
    index: '04',
    label: 'Team Sync',
    title: 'Connected restaurant operations',
    description:
      'Table QR sessions, waiter queues, kitchen displays, and billing records operate on a single platform rather than disconnected tools.',
  },
  {
    index: '05',
    label: 'Menu Control',
    title: 'Digital menu management',
    description:
      'Update categories, dish descriptions, pricing, and item availability digitally without reprinting paper menus every time the kitchen adjusts.',
  },
  {
    index: '06',
    label: 'Multi-Location',
    title: 'Branch-aware management',
    description:
      'Built on a multi-tenant, branch-aware architecture so hotels and restaurant groups can manage distinct branches, pricing, and staff roles cleanly.',
  },
];
