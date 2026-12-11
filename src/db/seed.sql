-- Yashil Maktab: Boshlang'ich ish turlari va 5 ta namunaviy maktab uchun SQL seed
-- Eslatma: Jadvallar Drizzle ORM (`npm run db:push`) orqali yaratiladi.

INSERT INTO work_types (name, points, icon, metric_kind)
SELECT v.name, v.points, v.icon, v.metric_kind
FROM (VALUES
  ('Daraxt ekish', 10, 'tree-pine', 'trees'),
  ('Makulatura yig''ish', 8, 'recycle', 'paper'),
  ('Maktab hovlisini obodonlashtirish', 7, 'flower-2', 'general'),
  ('Tozalash aksiyasi', 6, 'wind', 'general'),
  ('Ekologik dars/tadbir', 5, 'book-open', 'general')
) AS v(name, points, icon, metric_kind)
WHERE NOT EXISTS (SELECT 1 FROM work_types LIMIT 1);

INSERT INTO schools (name, number, address, access_code, is_active)
SELECT v.name, v.number, v.address, v.access_code, v.is_active
FROM (VALUES
  ('103-sonli umumiy o''rta ta''lim maktabi', '103', 'Farg''ona viloyati, Toshloq tumani, Mustaqillik MFY, 18-uy', 'EKO-103A', true),
  ('164-sonli ixtisoslashtirilgan davlat maktabi', '164', 'Farg''ona viloyati, Toshloq tumani, Zarkent MFY, 44-uy', 'EKO-164B', true),
  ('188-sonli umumiy o''rta ta''lim maktabi', '188', 'Farg''ona viloyati, Toshloq tumani, Sadda MFY, 9-uy', 'EKO-188C', true),
  ('217-sonli umumiy o''rta ta''lim maktabi', '217', 'Farg''ona viloyati, Toshloq tumani, Qumariq MFY, 25-uy', 'EKO-217D', true),
  ('90-sonli umumiy o''rta ta''lim maktabi', '90', 'Farg''ona viloyati, Toshloq tumani, Navbahor MFY, 14-uy', 'EKO-090E', true)
) AS v(name, number, address, access_code, is_active)
WHERE NOT EXISTS (SELECT 1 FROM schools LIMIT 1);
