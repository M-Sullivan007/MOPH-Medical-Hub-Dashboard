// Copy for the Project Introduction page, kept apart from layout code.
// Every statement is taken from a project document; `source` names it. Thai wording
// follows the inception report and the MOPH deck where they have Thai text.
// Do not add figures here without a source.

export interface Hub {
  id: 'service' | 'rnd' | 'product'; // matches backend/config.py GROUPS
  code: string;
  name: string;
  nameEn: string;
  role: string;
  /** Hub investment budget (warning-only ceiling), million THB. Since 2026-12-02 (user decision, to be
   *  confirmed by the project lead) these are the R&D-led reference budgets (REFERENCE_CASE); before
   *  that they were the MOPH deck's 25,000 / 5,000 / 37,000. Used for the over-budget check. */
  budget: number;
  gdpTarget: string;
  initiatives: string[];
}

export const SOURCES = {
  deck: 'กระทรวงสาธารณสุข, ข้อเสนอโครงการ Medical Investment Hub (260826_New investment)',
  inception: 'รายงานขั้นต้น (Inception Report), 9 ต.ค. 2569',
  tor: 'ขอบเขตของงาน (TOR) ข้อ 2 และข้อ 4',
  proposal: 'ข้อเสนอทางเทคนิค',
  workbook: 'แบบจำลอง SAM ของโครงการ',
  rndLed: 'ฉากทัศน์อ้างอิง R&D-led ตามความเห็นของผู้ว่าจ้าง (ธ.ค. 2569)',
} as const;

/**
 * The fixed R&D-led reference case (million THB), supplied by the client on 2026-12-02.
 * Used for comparison only: never written into the user's inputs and not editable on screen.
 * The economic results of this case are always calculated by the SAM engine, never stored here.
 */
export const REFERENCE_CASE = {
  label: 'กรณีอ้างอิง R&D-led',
  budgets: Object.freeze({ service: 20_615.93, rnd: 21_880.33, product: 20_933.07 }) as Readonly<Record<Hub['id'], number>>,
} as const;

export const COVER_INTRO =
  'เครื่องมือวิเคราะห์สำหรับนโยบาย Medical Investment Hub ใช้จัดสรรงบประมาณการลงทุนให้แก่ศูนย์กลางด้านบริการสุขภาพ ' +
  'ด้านวิจัยและพัฒนา และด้านผลิตภัณฑ์สุขภาพ และประเมินผลกระทบต่อระบบเศรษฐกิจโดยรวมด้วยแบบจำลองบัญชีเมทริกซ์สังคม ' +
  '(Social Accounting Matrix: SAM) ของโครงการ';

export const BACKGROUND: string[] = [
  'กระทรวงสาธารณสุขได้กำหนดนโยบาย “เศรษฐกิจสุขภาพสร้างรายได้ (Health for Wealth)” ประจำปีงบประมาณ พ.ศ. 2569 ' +
    'มุ่งเน้นการแก้ไขกฎหมายและกฎระเบียบที่เป็นอุปสรรค การส่งเสริมและดึงดูดการลงทุน การเร่งรัดการอนุมัติผลิตภัณฑ์สุขภาพ' +
    'เพื่อเข้าสู่ตลาดสากล และการยกระดับประเทศไทยให้เป็นศูนย์กลางด้านการแพทย์และสุขภาพระดับโลก',
  'ข้อเสนอโครงการ Medical Investment Hub แปลงนโยบายดังกล่าวเป็นสามเสาหลัก ได้แก่ ด้านบริการ (Service) ' +
    'ด้านวิจัยและพัฒนา (R&D) และด้านผลิตภัณฑ์และการผลิตเพื่อสุขภาพ (Product & Health Manufacturing) ' +
    'พร้อมเป้าหมายการลงทุนและผลกระทบต่อ GDP ของแต่ละเสาหลัก โดยระบุว่าการเติบโตทางเศรษฐกิจที่ชะลอลง ' +
    'สังคมสูงวัย และค่าใช้จ่ายสุขภาพที่เพิ่มขึ้น ทำให้กระทรวงสาธารณสุขต้องปรับบทบาทจากผู้ให้บริการสุขภาพ ' +
    'ไปสู่การเป็นกลไกขับเคลื่อนเศรษฐกิจสุขภาพของประเทศ',
  'ข้อมูลด้านการเงินการคลังและเศรษฐกิจสุขภาพมีที่มาจากหลายหน่วยงาน โดยมีขอบเขตและปีฐานแตกต่างกัน ' +
    'โครงการนี้จึงเชื่อมโยงข้อมูลดังกล่าวอย่างเป็นระบบ เพื่อให้การตัดสินใจด้านการลงทุนและนโยบายตั้งอยู่บนหลักฐาน' +
    'ด้านมูลค่าทางเศรษฐกิจ',
];
export const BACKGROUND_SOURCES = [SOURCES.inception, SOURCES.deck];

export const PROJECT_OBJECTIVES: string[] = [
  'เพื่อวิเคราะห์สถานการณ์และโครงสร้างข้อมูลการเงินการคลังและเศรษฐกิจสุขภาพ เพื่อจัดทำข้อมูลประกอบการตัดสินใจเชิงนโยบาย',
  'เพื่อสนับสนุนการตัดสินใจเชิงนโยบายด้านสุขภาพและการบริหารจัดการงบประมาณด้านสุขภาพที่แม่นยำและมีประสิทธิภาพ',
  'เพื่อประเมินสถานะปัจจุบัน ศักยภาพ และมูลค่าเพิ่มทางเศรษฐกิจของกิจกรรมภายใต้นโยบายกระทรวงสาธารณสุข',
];

export const POLICY_GOALS: { value: string; label: string; note: string }[] = [
  { value: '≥ 0.5%', label: 'ผลกระทบต่อ GDP', note: 'มากกว่า 100,000 ล้านบาท' },
  { value: '≥ 0.3%', label: 'การลงทุนเพิ่มเติม (ต่อ GDP)', note: 'มากกว่า 68,000 ล้านบาท' },
  { value: 'Top 50', label: 'ขีดความสามารถในการแข่งขัน', note: 'อันดับด้าน Health & Environment จากอันดับที่ 56 สู่อันดับที่ 50' },
];

export const DASHBOARD_OBJECTIVE =
  'ระบบนี้เป็นต้นแบบสำหรับทดลองว่า การจัดสรรงบประมาณการลงทุนให้แก่ 3 ศูนย์กลางภายใต้ Medical Investment Hub ' +
  'จะเปลี่ยนแปลงผลลัพธ์ของแบบจำลอง SAM อย่างไร ทั้งนี้ ความเชื่อมโยงกับเครื่องมือคำนวณที่ปรับแก้ได้ตามสัญญาจ้าง' +
  'ยังอยู่ระหว่างการยืนยัน';

export const HUBS: Hub[] = [
  {
    id: 'service',
    code: 'E1',
    name: 'ศูนย์กลางบริการสุขภาพนานาชาติ',
    nameEn: 'Service Hub',
    role: 'เชื่อมโยงผู้ป่วยต่างชาติ บริษัทประกัน และหน่วยงานภาครัฐของต่างประเทศ เข้าสู่บริการสุขภาพของไทย ' +
      'และยกระดับโรงพยาบาลรัฐสู่บริการพรีเมียมมาตรฐานสากล',
    budget: 20_615.93,
    gdpTarget: '+0.20%',
    initiatives: ['International Health Agency', 'Public Premium Flagship Hospital', 'Health Marketplace', 'Data & Access'],
  },
  {
    id: 'rnd',
    code: 'E2',
    name: 'ศูนย์กลางวิจัยและพัฒนานวัตกรรมทางการแพทย์',
    nameEn: 'R&D Hub',
    role: 'ลดขั้นตอนการอนุมัติ ปลดล็อกข้อจำกัดด้านกฎระเบียบ เชื่อมโยงข้อมูลสุขภาพและงานวิจัย ' +
      'และยกระดับไทยเป็นฐานวิจัยทางคลินิกที่ดึงดูดการลงทุน R&D จากบริษัทระดับโลก',
    budget: 21_880.33,
    gdpTarget: '+0.05%',
    initiatives: ['One-Stop Approval', 'Fast Track & Regulatory Sandbox', 'Data & Research Platform', 'Clinical Trials & Global R&D Partnership'],
  },
  {
    id: 'product',
    code: 'E3',
    name: 'ศูนย์กลางการผลิตผลิตภัณฑ์และนวัตกรรมสุขภาพ',
    nameEn: 'Product & Health Manufacturing Hub',
    role: 'กำหนดทิศทางลดการพึ่งพาการนำเข้ายา ถ่ายทอดเทคโนโลยี และพัฒนาการผลิตในประเทศจากการผสมและบรรจุ ' +
      'ไปสู่วัตถุดิบทางยา (API) ชีววัตถุ และผลิตภัณฑ์สุขภาพมูลค่าสูง',
    budget: 20_933.07,
    gdpTarget: '+0.25%',
    initiatives: ['Investment & Manufacturing MOU', 'Pharmaceutical Supply Chain Roadmap', 'Technology Transfer', 'Local Manufacturing & API'],
  },
];

export const METHOD_STEPS: { title: string; body: string }[] = [
  {
    title: 'บัญชีเมทริกซ์สังคมของระบบเศรษฐกิจไทย',
    body: 'แบบจำลองใช้ SAM ด้านสุขภาพจำนวน 133 บัญชี ประกอบด้วยสาขาการผลิต 42 สาขา (เป็นสาขาสุขภาพ 16 สาขา) ' +
      'สินค้าของแต่ละสาขา แรงงานและทุน ภาษี และครัวเรือน 5 กลุ่มรายได้ หน่วยเป็นพันบาท ' +
      'โดยภาครัฐ ต่างประเทศ และบัญชีออม-ลงทุน กำหนดให้เป็นปัจจัยภายนอกระบบ',
  },
  {
    title: 'งบประมาณการลงทุนเข้าสู่แบบจำลองในรูปอุปสงค์ขั้นสุดท้ายที่เพิ่มขึ้น',
    body: 'งบลงทุนของแต่ละศูนย์กลางจะถูกจัดสรรเข้าสาขาการผลิตของศูนย์กลางนั้นตามสัดส่วนคงที่ (รวม 16 สาขา) ' +
      'และนำไปเป็นแรงกระตุ้นด้านอุปสงค์ต่อสินค้าที่ผลิตในประเทศของสาขานั้น',
  },
  {
    title: 'คำนวณผลของตัวทวีคูณ',
    body: 'ผลกระทบคำนวณตามสูตรของแบบจำลอง: ผลกระทบ = (I − A)⁻¹ × แรงกระตุ้น ' +
      'ซึ่งครอบคลุมผลทางตรง และผลทางอ้อมผ่านห่วงโซ่อุปทานและรายได้ครัวเรือน ' +
      'ค่าสัมประสิทธิ์ที่ใช้สร้างจากแบบจำลอง SAM โดยตรง และตรวจสอบแล้วว่าให้ผลตรงกับการคำนวณใน Microsoft Excel',
  },
  {
    title: 'อ่านผลลัพธ์ 2 ตัวชี้วัด',
    body: 'การเปลี่ยนแปลงของ GDP คือผลกระทบต่อมูลค่าเพิ่มรวม คิดเป็นสัดส่วนของมูลค่าเพิ่มในปีฐานของ SAM ' +
      'ส่วนผลกระทบทางเศรษฐกิจรวม คือผลกระทบต่อมูลค่าผลผลิตรวมของสาขาการผลิตทั้ง 42 สาขา หน่วยเป็นบาท',
  },
];

export const LIMITATIONS: string[] = [
  'ผลลัพธ์เป็นผลของตัวทวีคูณ ณ ปีฐาน (static) ไม่มีมิติด้านเวลา และไม่ใช่การพยากรณ์ GDP',
  'การพยากรณ์ GDP หลายปี และการกำหนดแรงกระตุ้นการลงทุนรายปี อยู่นอกขอบเขตปัจจุบัน ' +
    'สามารถพัฒนาได้ในระยะต่อไปเมื่อมีแผนแรงกระตุ้นและช่วงเวลาที่มีรายละเอียดเพียงพอ',
  'แบบจำลองไม่รวมผลด้านราคาและข้อจำกัดด้านกำลังการผลิต (ตามที่ระบุในข้อเสนอทางเทคนิค) ' +
    'ผลกระทบจึงอาจสูงกว่าความเป็นจริงในสาขาที่ไม่สามารถขยายการผลิตได้รวดเร็ว',
  'การเปลี่ยนแปลงของ GDP วัดเทียบกับมูลค่าเพิ่มในปีฐานของ SAM (ประมาณ 17.57 ล้านล้านบาท) ' +
    'ไม่ใช่ GDP ของปีปัจจุบัน',
  'ผลลัพธ์อ้างอิงแบบจำลอง SAM ฉบับปัจจุบัน หากแบบจำลองมีการปรับปรุง ต้องสร้างค่าสัมประสิทธิ์ใหม่และตรวจสอบกับ Excel อีกครั้ง',
];
