CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, category TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','upcoming')), cover_data TEXT NOT NULL DEFAULT '', cover_type TEXT NOT NULL DEFAULT '', sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS projects_public_order ON projects(status, sort_order, created_at);
INSERT OR IGNORE INTO projects (id,title,slug,category,description,url,status,sort_order,created_at,updated_at) VALUES
('influente','INFLUENTE','influente','STYLE / IDENTITY','Abbigliamento, stile e identità. Un brand che esprime personalità attraverso il linguaggio della moda.','https://influente.it','active',1,'2026-12-06','2026-12-06'),
('asterod','ASTEROD','asterod','DISCOVER / CONNECT','Business discovery e opportunità. Una piattaforma per esplorare nuove traiettorie imprenditoriali.','https://asterod.com','active',2,'2026-12-06','2026-12-06'),
('stonant','STONANT','stonant','MUSIC / ARTISTS','Musica e talenti. Una vetrina digitale dedicata ad artisti, cantanti e nuove produzioni.','https://stonant.com','active',3,'2026-12-06','2026-12-06'),
('fine-villas','FINE VILLAS','fine-villas','PLACES / HOSPITALITY','Ville e ospitalità. Un progetto dedicato alla valorizzazione di luoghi e soggiorni di pregio.','https://fine-villas.com','active',4,'2026-12-06','2026-12-06'),
('aiverseo','AIVERSEO','aiverseo','DIGITAL FRONTIERS','Un''idea dedicata a visibilità digitale, strategie SEO e nuovi strumenti per il web.','https://aiverseo.com','upcoming',5,'2026-12-06','2026-12-06'),
('contacto-alieno','CONTACTO ALIENO','contacto-alieno','UNKNOWN TERRITORIES','Un nuovo universo creativo, ancora da definire. Un progetto fuori dagli schemi.','https://contactoalieno.com','upcoming',6,'2026-12-06','2026-12-06'),
('sound-tourism','SOUND TOURISM','soundtourism','MUSIC & TRAVEL','Un progetto che unisce musica, artisti e luoghi, per esplorare nuove forme di turismo ed esperienze sonore.','https://soundtourism.com','upcoming',7,'2026-12-06','2026-12-06');
