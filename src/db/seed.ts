import * as dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminActivityLogs,
  admins,
  schools,
  workImages,
  works,
  workTypes,
} from './schema.ts';

dotenv.config();

const DEFAULT_WORK_TYPES = [
  { name: 'Daraxt ekish', points: 10, icon: 'tree-pine', metricKind: 'trees' },
  { name: "Makulatura yig'ish", points: 8, icon: 'recycle', metricKind: 'paper' },
  { name: 'Maktab hovlisini obodonlashtirish', points: 7, icon: 'flower-2', metricKind: 'general' },
  { name: 'Tozalash aksiyasi', points: 6, icon: 'wind', metricKind: 'general' },
  { name: 'Ekologik dars/tadbir', points: 5, icon: 'book-open', metricKind: 'general' },
];

const SAMPLE_SCHOOLS = [
  {
    name: '103-sonli umumiy o‘rta ta’lim maktabi',
    number: '103',
    address: 'Farg‘ona viloyati, Toshloq tumani, Mustaqillik MFY, 18-uy',
    accessCode: 'EKO-103A',
    isActive: true,
  },
  {
    name: '164-sonli ixtisoslashtirilgan davlat maktabi',
    number: '164',
    address: 'Farg‘ona viloyati, Toshloq tumani, Zarkent MFY, 44-uy',
    accessCode: 'EKO-164B',
    isActive: true,
  },
  {
    name: '188-sonli umumiy o‘rta ta’lim maktabi',
    number: '188',
    address: 'Farg‘ona viloyati, Toshloq tumani, Sadda MFY, 9-uy',
    accessCode: 'EKO-188C',
    isActive: true,
  },
  {
    name: '217-sonli umumiy o‘rta ta’lim maktabi',
    number: '217',
    address: 'Farg‘ona viloyati, Toshloq tumani, Qumariq MFY, 25-uy',
    accessCode: 'EKO-217D',
    isActive: true,
  },
  {
    name: '90-sonli umumiy o‘rta ta’lim maktabi',
    number: '90',
    address: 'Farg‘ona viloyati, Toshloq tumani, Navbahor MFY, 14-uy',
    accessCode: 'EKO-090E',
    isActive: true,
  },
];

async function seed() {
  console.log('Seeding Yashil Maktab database...');

  // 1. Seed work types
  const existingTypes = await db.select().from(workTypes);
  const typeMap = new Map<string, number>();

  if (existingTypes.length === 0) {
    const inserted = await db.insert(workTypes).values(DEFAULT_WORK_TYPES).returning();
    for (const t of inserted) {
      typeMap.set(t.name, t.id);
    }
  } else {
    for (const t of existingTypes) {
      typeMap.set(t.name, t.id);
    }
  }

  // 2. Seed schools
  const existingSchools = await db.select().from(schools);
  const schoolMap = new Map<string, number>();

  if (existingSchools.length === 0) {
    const inserted = await db.insert(schools).values(SAMPLE_SCHOOLS).returning();
    for (const s of inserted) {
      schoolMap.set(s.number, s.id);
    }
  } else {
    for (const s of existingSchools) {
      schoolMap.set(s.number, s.id);
    }
  }

  // 3. Seed admin if ADMIN_LOGIN and ADMIN_PASSWORD are provided via env
  const envLogin = process.env['ADMIN_LOGIN']?.trim();
  const envPassword = process.env['ADMIN_PASSWORD']?.trim();
  if (envLogin && envPassword) {
    const existingAdmin = await db
      .select()
      .from(admins)
      .where(eq(admins.login, envLogin))
      .limit(1);
    if (existingAdmin.length === 0) {
      const passwordHash = await bcrypt.hash(envPassword, 12);
      await db.insert(admins).values({ login: envLogin, passwordHash });
      console.log(`Initial admin '${envLogin}' created.`);
    }
  }

  // 4. Seed sample eco works if none exist
  const existingWorks = await db.select().from(works).limit(1);
  if (existingWorks.length === 0) {
    const tTree = typeMap.get('Daraxt ekish')!;
    const tPaper = typeMap.get("Makulatura yig'ish")!;
    const tGarden = typeMap.get('Maktab hovlisini obodonlashtirish')!;
    const tClean = typeMap.get('Tozalash aksiyasi')!;
    const tLesson = typeMap.get('Ekologik dars/tadbir')!;

    const s103 = schoolMap.get('103')!;
    const s164 = schoolMap.get('164')!;
    const s188 = schoolMap.get('188')!;
    const s217 = schoolMap.get('217')!;
    const s90 = schoolMap.get('90')!;

    const sampleWorks = [
      {
        schoolId: s103,
        typeId: tTree,
        title: '“Yashil makon” kuzgi ko‘chat ekish hasharida 85 tup chinor ekildi',
        description:
          '8–11-sinf o‘quvchilari hamda biologiya o‘qituvchilari ishtirokida maktab bog‘i va yo‘lak bo‘ylariga 85 tup manzarali ko‘chat o‘tqazilib, tomchilatib sug‘orish tizimi yo‘lga qo‘yildi.',
        workDate: '2026-12-09',
        quantity: 85,
        status: 'approved',
        image: '/src/assets/images/work_tree_planting_1796978229918.jpg',
      },
      {
        schoolId: s164,
        typeId: tPaper,
        title: '“Qog‘ozga ikkinchi hayot” makulatura yig‘ish haftaligi',
        description:
          'Barcha sinflar o‘rtasida o‘tkazilgan ekologik musobaqa natijasida 420 kg eski daftar, gazeta va karton qutilar yig‘ilib, qayta ishlash korxonasiga topshirildi.',
        workDate: '2026-12-08',
        quantity: 420,
        status: 'approved',
        image: '/src/assets/images/work_paper_recycling_1796978245882.jpg',
      },
      {
        schoolId: s188,
        typeId: tGarden,
        title: 'Maktab markaziy hovlisida yangi gulzor va yashil dam olish hududi',
        description:
          'O‘quvchilar va ota-onalar ko‘magida maktab hovlisidagi 180 kv.m maydon obodonlashtirilib, ko‘p yillik gullar va butalar ekildi.',
        workDate: '2026-12-07',
        quantity: 1,
        status: 'approved',
        image: '/src/assets/images/work_courtyard_garden_1796978232541.jpg',
      },
      {
        schoolId: s103,
        typeId: tPaper,
        title: 'Dekabr oyi makulatura topshirish aksiyasi',
        description:
          'Boshlang‘ich sinf o‘quvchilari tomonidan 310 kg ikkilamchi qog‘oz xomashyosi saralab yig‘ildi va qayta ishlashga yuborildi.',
        workDate: '2026-12-05',
        quantity: 310,
        status: 'approved',
        image: '/src/assets/images/work_paper_recycling_1796978245882.jpg',
      },
      {
        schoolId: s217,
        typeId: tClean,
        title: 'Maktab atrofidagi xiyobon va piyodalar yo‘lagini tozalash aksiyasi',
        description:
          '“Toza hudud — sog‘lom avlod” shiori ostida 9-sinf ko‘ngillilari tomonidan 1,2 km uzunlikdagi yashil hudud xazon va chiqindilardan tozalandi.',
        workDate: '2026-12-04',
        quantity: 1,
        status: 'approved',
        image: '/src/assets/images/work_cleanup_action_1796978252174.jpg',
      },
      {
        schoolId: s90,
        typeId: tLesson,
        title: '“Suv va tabiatni asraylik” ochiq ekologik laboratoriya darsi',
        description:
          '6-sinf o‘quvchilari uchun amaliy botanika va suv tejamkorligi bo‘yicha ochiq mashg‘ulot o‘tkazildi, sinf xonalarida yashil burchak tashkil etildi.',
        workDate: '2026-12-02',
        quantity: 1,
        status: 'approved',
        image: '/src/assets/images/work_eco_lesson_1796978230833.jpg',
      },
      {
        schoolId: s164,
        typeId: tTree,
        title: 'Maktab sport maydoni atrofida 60 tup mevali daraxt ekish',
        description:
          'Kuzgi mavsum doirasida sport maydoni chetiga 60 tup bodom va o‘rik ko‘chatlari ekilib, parvarishlash sinflarga biriktirildi.',
        workDate: '2026-11-24',
        quantity: 60,
        status: 'approved',
        image: '/src/assets/images/work_tree_planting_1796978229918.jpg',
      },
      {
        schoolId: s188,
        typeId: tTree,
        title: '“Bitiruvchilar bog‘i” loyihasi doirasida 50 tup archa ekildi',
        description:
          '11-sinf bitiruvchilari tashabbusi bilan maktab kirish qismida doimiy yashil archazor barpo etildi.',
        workDate: '2026-11-18',
        quantity: 50,
        status: 'approved',
        image: '/src/assets/images/work_tree_planting_1796978229918.jpg',
      },
      {
        schoolId: s217,
        typeId: tPaper,
        title: 'Noyabr oyi karton va qog‘oz saralash marafoni',
        description:
          'Maktab eko-klubi a’zolari tomonidan 280 kg makulatura yig‘ilib, qayta ishlash punktiga topshirildi.',
        workDate: '2026-11-15',
        quantity: 280,
        status: 'approved',
        image: '/src/assets/images/work_paper_recycling_1796978245882.jpg',
      },
      {
        schoolId: s103,
        typeId: tGarden,
        title: 'Kuzgi gulzorlarni yangilash va daraxtlarni oqlash tadbiri',
        description:
          'Maktab hovlisidagi barcha mevali va manzarali daraxtlar parvarishlandi, yo‘laklar tartibga keltirildi.',
        workDate: '2026-11-11',
        quantity: 1,
        status: 'approved',
        image: '/src/assets/images/work_courtyard_garden_1796978232541.jpg',
      },
      {
        schoolId: s90,
        typeId: tTree,
        title: 'Maktab oldi ko‘chasiga 45 tup eman ko‘chati o‘tqazildi',
        description:
          'Mahalla faollari va o‘quvchilar birgalikda Novza ko‘chasi bo‘ylab 45 tup eman ko‘chati ekdi.',
        workDate: '2026-12-10',
        quantity: 45,
        status: 'pending',
        image: '/src/assets/images/work_tree_planting_1796978229918.jpg',
      },
      {
        schoolId: s217,
        typeId: tLesson,
        title: 'Chiqindilarni saralash bo‘yicha 5-sinflar viktorinasi',
        description:
          'O‘quvchilar plastik, qog‘oz va organik chiqindilarni alohida ajratish qoidalarini amaliy o‘yin orqali o‘rgandi.',
        workDate: '2026-12-10',
        quantity: 1,
        status: 'pending',
        image: '/src/assets/images/work_eco_lesson_1796978230833.jpg',
      },
    ];

    for (const item of sampleWorks) {
      const [insertedWork] = await db
        .insert(works)
        .values({
          schoolId: item.schoolId,
          typeId: item.typeId,
          title: item.title,
          description: item.description,
          workDate: item.workDate,
          quantity: item.quantity,
          status: item.status,
        })
        .returning();

      await db.insert(workImages).values({
        workId: insertedWork.id,
        imageUrl: item.image,
      });
    }

    await db.insert(adminActivityLogs).values([
      {
        actor: 'Tizim',
        action: 'Ish tasdiqlandi',
        target: '103-maktab — “Yashil makon” ko‘chat ekish hasharida 85 tup chinor ekildi (+10 ball)',
      },
      {
        actor: 'Tizim',
        action: 'Ish tasdiqlandi',
        target: '164-maktab — “Qog‘ozga ikkinchi hayot” makulatura yig‘ish haftaligi (+8 ball)',
      },
      {
        actor: 'Tizim',
        action: 'Yangi ish yuborildi',
        target: '90-maktab — Maktab oldi ko‘chasiga 45 tup eman ko‘chati o‘tqazildi',
      },
    ]);
  }

  console.log('Seed completed successfully.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
