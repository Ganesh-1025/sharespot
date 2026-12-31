-- College things come first in every category list, then books, then the rest.
alter table public.categories add column position integer not null default 100;
insert into public.categories (name, slug, icon, position) values ('College', 'college', '🎓', 0);
update public.categories set position = 1 where slug = 'books';
