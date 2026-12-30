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
  ('Quva tumani 21-maktab', '21', 'Farg''ona viloyati, Quva tumani', 'QUVA-021', true),
  ('Quva tumani 56-maktab', '56', 'Farg''ona viloyati, Quva tumani', 'QUVA-056', true),
  ('Quva tumani 15-maktab', '15', 'Farg''ona viloyati, Quva tumani', 'QUVA-015', true),
  ('Quva tumani 29-maktab', '29', 'Farg''ona viloyati, Quva tumani', 'QUVA-029', true)
) AS v(name, number, address, access_code, is_active)
WHERE NOT EXISTS (SELECT 1 FROM schools LIMIT 1);
