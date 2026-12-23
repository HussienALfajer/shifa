// The common agents of the allergy editor (spec A-07 criterion 51, improvement 15; CLN-37; slice
// A-07-05), versions in code, oldest first. Names are Shifa's own wording, as clinics say them; an
// agent not listed is typed. An `id` keeps its meaning over every version. A published version is
// never edited: a change adds one after it. Clinics see a version only once the super admin has
// recorded its clinical review and enabled it.

export interface AllergenItem {
  readonly id: string;
  readonly nameAr: string;
  readonly nameEn: string;
}

export interface AllergenVersion {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly items: readonly AllergenItem[];
}

const agent = (id: string, nameAr: string, nameEn: string): AllergenItem => ({
  id,
  nameAr,
  nameEn,
});

/** The commonest first, by group: medicines, contrast and materials, food, the surroundings. */
export const ALLERGENS_2026_1: AllergenVersion = {
  version: '2026.1',
  items: [
    agent('penicillin', 'البنسلين', 'Penicillin'),
    agent('amoxicillin', 'الأموكسيسيلين', 'Amoxicillin'),
    agent('cephalosporins', 'السيفالوسبورينات', 'Cephalosporins'),
    agent('sulfonamides', 'السلفوناميدات (السلفا)', 'Sulfonamides'),
    agent('macrolides', 'الماكروليدات', 'Macrolides'),
    agent('quinolones', 'الكينولونات', 'Quinolones'),
    agent('tetracyclines', 'التتراسيكلينات', 'Tetracyclines'),
    agent('aspirin', 'الأسبرين', 'Aspirin'),
    agent('ibuprofen', 'الإيبوبروفين', 'Ibuprofen'),
    agent('diclofenac', 'الديكلوفيناك', 'Diclofenac'),
    agent('metamizole', 'الميتاميزول (الديبيرون)', 'Metamizole'),
    agent('paracetamol', 'الباراسيتامول', 'Paracetamol'),
    agent('codeine', 'الكودئين', 'Codeine'),
    agent('morphine', 'المورفين', 'Morphine'),
    agent('lidocaine', 'الليدوكائين', 'Lidocaine'),
    agent('insulin', 'الإنسولين', 'Insulin'),
    agent('carbamazepine', 'الكاربامازيبين', 'Carbamazepine'),
    agent('phenytoin', 'الفينيتوئين', 'Phenytoin'),
    agent('allopurinol', 'الألوبيورينول', 'Allopurinol'),
    agent('iodinated-contrast', 'المواد الظليلة اليودية', 'Iodinated contrast media'),
    agent('povidone-iodine', 'اليود الموضعي (البوفيدون)', 'Povidone-iodine'),
    agent('latex', 'اللاتكس', 'Latex'),
    agent('adhesive-tape', 'اللاصق الطبي', 'Adhesive tape'),
    agent('nickel', 'النيكل', 'Nickel'),
    agent('egg', 'البيض', 'Egg'),
    agent('cow-milk', 'حليب البقر', 'Cow’s milk'),
    agent('peanut', 'الفول السوداني', 'Peanut'),
    agent('tree-nuts', 'المكسرات', 'Tree nuts'),
    agent('sesame', 'السمسم', 'Sesame'),
    agent('fish', 'السمك', 'Fish'),
    agent('shellfish', 'القشريات والمحار', 'Shellfish'),
    agent('wheat', 'القمح', 'Wheat'),
    agent('soy', 'الصويا', 'Soy'),
    agent('strawberry', 'الفراولة (الفريز)', 'Strawberry'),
    agent('pollen', 'غبار الطلع', 'Pollen'),
    agent('house-dust-mite', 'عث غبار المنزل', 'House dust mite'),
    agent('mould', 'العفن', 'Mould'),
    agent('animal-dander', 'وبر الحيوانات', 'Animal dander'),
    agent('bee-wasp-sting', 'لسع النحل والدبابير', 'Bee or wasp sting'),
  ],
};

/** Every published version, oldest first. */
export const PUBLISHED_ALLERGENS: readonly AllergenVersion[] = [ALLERGENS_2026_1];
