-- ==========================================================================
-- Reservalope · Migración 33 · Tienda en línea (tienda.html)
-- --------------------------------------------------------------------------
--   public.tienda_ajustes       una sola fila: tienda abierta o cerrada,
--                               WhatsApp de ventas y costos de envío
--   public.tienda_productos     catálogo (BORRADOR no se ve en la web)
--   public.tienda_pedidos       pedidos con copia de precio y costo
--   public.tienda_reclamos      Libro de Reclamaciones: no se edita ni se borra,
--                               solo se responde (una vez)
--   public.tienda_consultar_pedido  estado de un pedido (número + celular)
--   public.tienda_crear_reclamo     funciona aunque la tienda esté cerrada
--   bucket "tienda"             fotos de los productos
--   public.tienda_catalogo      lo que lee la web (anon). NUNCA incluye costos
--   public.tienda_crear_pedido  única forma de crear un pedido: el precio, el
--                               envío y el stock los decide el servidor
-- Solo el superadministrador administra la tienda (RLS).
-- La tienda queda CERRADA y los productos en BORRADOR: no se puede vender
-- hasta confirmar proveedor, costos y WhatsApp en /tienda-admin.
-- No toca datos de los negocios. Se puede volver a ejecutar. Falla solo si
-- un negocio ya usa el enlace "tienda" o "tienda-admin" (cámbialo antes).
-- ==========================================================================

create table if not exists public.tienda_ajustes (
  id                 boolean primary key default true check (id),
  activa             boolean not null default false,
  nombre             text not null default 'Chapaloya' check (char_length(nombre) between 2 and 40),
  titular            text not null default 'Duerme mejor en las noches de calor y zancudos' check (char_length(titular) between 2 and 80),
  bajada             text not null default 'Haz tu pedido aquí y coordinamos la entrega por WhatsApp. En Trujillo pagas al recibir.' check (char_length(bajada) <= 200),
  whatsapp           text not null default '' check (whatsapp = '' or whatsapp ~ '^9[0-9]{8}$'),
  envio_trujillo     numeric(8,2) not null default 7 check (envio_trujillo >= 0),
  envio_lima         numeric(8,2) not null default 15 check (envio_lima >= 0),
  envio_provincia    numeric(8,2) not null default 15 check (envio_provincia >= 0),
  envio_gratis_desde numeric(8,2) check (envio_gratis_desde > 0),
  entrega_trujillo   text not null default '' check (char_length(entrega_trujillo) <= 60),    -- plazo, ej. "1 a 2 días hábiles"
  entrega_lima       text not null default '' check (char_length(entrega_lima) <= 60),
  entrega_provincia  text not null default '' check (char_length(entrega_provincia) <= 60),
  dias_cambio        integer check (dias_cambio between 1 and 90),                            -- cambio por decisión del cliente (vacío = no se ofrece)
  razon_social       text not null default '' check (char_length(razon_social) <= 120),
  ruc                text not null default '' check (ruc = '' or ruc ~ '^(10|15|17|20)[0-9]{9}$'),
  direccion          text not null default '' check (char_length(direccion) <= 160),
  correo             text not null default '' check (correo = '' or (char_length(correo) <= 160 and correo ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  horario            text not null default '' check (char_length(horario) <= 80),
  -- No se vende sin que el cliente sepa a quién le compra y cómo reclamar
  constraint tienda_activa_completa check (not activa or (whatsapp <> '' and razon_social <> '' and ruc <> '' and direccion <> '' and correo <> ''))
);
insert into public.tienda_ajustes (id) values (true) on conflict do nothing;

create table if not exists public.tienda_productos (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  nombre      text not null check (char_length(nombre) between 2 and 80),
  resumen     text not null default '' check (char_length(resumen) <= 160),
  descripcion text not null default '' check (char_length(descripcion) <= 2000),
  precio      numeric(8,2) not null check (precio > 0),
  costo       numeric(8,2) check (costo >= 0),
  caracteristicas text not null default '' check (char_length(caracteristicas) <= 1000),        -- una por línea: "Medida: 2 plazas"
  garantia    text not null default '' check (char_length(garantia) <= 120),
  fotos       text[] not null default '{}' check (cardinality(fotos) <= 6 and array_position(fotos, null) is null
                and array_to_string(fotos, ' ') ~ '^(https://[^[:space:]"<>]+( |$))*$' and char_length(array_to_string(fotos, ' ')) <= 3000),
  arte        text not null default '' check (arte in ('', 'mosquitero', 'raqueta', 'ventilador', 'cuello', 'mano', 'placa')),
  detalle     text not null default '' check (char_length(detalle) <= 80),   -- dato que se pide al comprar (vacío = ninguno)
  stock       integer check (stock >= 0),
  estado      text not null default 'BORRADOR' check (estado in ('BORRADOR', 'PUBLICADO')),
  orden       integer not null default 0
);

create table if not exists public.tienda_pedidos (
  id         uuid primary key,
  numero     bigint generated always as identity (start with 1001) unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  nombre     text not null check (char_length(nombre) between 2 and 80),
  celular    text not null check (celular ~ '^9[0-9]{8}$'),
  zona       text not null check (zona in ('TRUJILLO', 'LIMA', 'PROVINCIA')),
  pago       text not null check (pago = 'YAPE' or (pago = 'CONTRAENTREGA' and zona = 'TRUJILLO')),
  direccion  text not null check (char_length(direccion) between 5 and 200),
  items      jsonb not null,
  subtotal   numeric(10,2) not null,
  envio      numeric(8,2) not null,
  total      numeric(10,2) not null,
  estado     text not null default 'NUEVO' check (estado in ('NUEVO', 'PAGADO', 'ENVIADO', 'ENTREGADO', 'CANCELADO')),
  nota       text not null default '' check (char_length(nota) <= 1000)
);
create index if not exists tienda_pedidos_created_at_idx on public.tienda_pedidos (created_at desc);
create index if not exists tienda_pedidos_celular_idx on public.tienda_pedidos (celular, created_at desc);

create table if not exists public.tienda_reclamos (
  id             uuid primary key,
  numero         bigint generated always as identity unique,
  created_at     timestamptz not null default now(),
  tipo           text not null check (tipo in ('RECLAMO', 'QUEJA')),
  nombre         text not null check (char_length(nombre) between 2 and 120),
  documento      text not null check (documento ~ '^[A-Za-z0-9-]{8,15}$'),
  domicilio      text not null check (char_length(domicilio) between 5 and 200),
  celular        text not null check (celular ~ '^[0-9]{6,15}$'),
  correo         text not null check (char_length(correo) <= 160 and correo ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  apoderado      text not null default '' check (char_length(apoderado) <= 120),
  bien           text not null check (bien in ('PRODUCTO', 'SERVICIO')),
  descripcion    text not null check (char_length(descripcion) between 2 and 300),
  monto          numeric(10,2) check (monto >= 0),
  pedido         text not null default '' check (char_length(pedido) <= 20),
  detalle        text not null check (char_length(detalle) between 10 and 3000),
  solicitud      text not null check (char_length(solicitud) between 5 and 1000),
  respuesta      text not null default '' check (char_length(respuesta) <= 3000),
  respondido_at  timestamptz
);

-- ---------------- Permisos ----------------
alter table public.tienda_ajustes enable row level security;
alter table public.tienda_productos enable row level security;
alter table public.tienda_pedidos enable row level security;
alter table public.tienda_reclamos enable row level security;

drop policy if exists tienda_ajustes_super on public.tienda_ajustes;
create policy tienda_ajustes_super on public.tienda_ajustes for all to authenticated
  using ((select private.is_superadmin())) with check ((select private.is_superadmin()));
drop policy if exists tienda_productos_super on public.tienda_productos;
create policy tienda_productos_super on public.tienda_productos for all to authenticated
  using ((select private.is_superadmin())) with check ((select private.is_superadmin()));
drop policy if exists tienda_pedidos_super on public.tienda_pedidos;
create policy tienda_pedidos_super on public.tienda_pedidos for all to authenticated
  using ((select private.is_superadmin())) with check ((select private.is_superadmin()));

drop policy if exists tienda_reclamos_super on public.tienda_reclamos;
create policy tienda_reclamos_super on public.tienda_reclamos for all to authenticated
  using ((select private.is_superadmin())) with check ((select private.is_superadmin()));

revoke all on public.tienda_ajustes, public.tienda_productos, public.tienda_pedidos, public.tienda_reclamos from anon, authenticated;
grant select, update on public.tienda_ajustes to authenticated;
grant select, insert, update, delete on public.tienda_productos to authenticated;
grant select on public.tienda_pedidos to authenticated;
grant update (estado, nota) on public.tienda_pedidos to authenticated;   -- importes y datos del pedido no se editan
grant select on public.tienda_reclamos to authenticated;
grant update (respuesta) on public.tienda_reclamos to authenticated;     -- un reclamo no se edita ni se borra
grant all on public.tienda_ajustes, public.tienda_productos, public.tienda_pedidos, public.tienda_reclamos to service_role;

-- ---------------- Cambio de estado: al cancelar, el stock vuelve ----------------
create or replace function private.tienda_pedido_cambio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if old.estado = 'CANCELADO' and new.estado <> 'CANCELADO' then
    raise exception 'Un pedido cancelado no se puede reabrir.' using errcode = '22023';
  end if;
  if new.estado = 'CANCELADO' and old.estado <> 'CANCELADO' then
    update public.tienda_productos p set stock = p.stock + x.cantidad
    from (select (i ->> 'producto_id')::uuid as id, sum((i ->> 'cantidad')::int)::int as cantidad
          from jsonb_array_elements(new.items) i group by 1) x
    where p.id = x.id and p.stock is not null;
  end if;
  return new;
end $$;
drop trigger if exists tienda_pedido_cambio on public.tienda_pedidos;
create trigger tienda_pedido_cambio before update on public.tienda_pedidos
  for each row execute function private.tienda_pedido_cambio();
revoke all on function private.tienda_pedido_cambio() from public;

-- ---------------- Respuesta de un reclamo: una sola vez, con su fecha ----------------
create or replace function private.tienda_reclamo_respuesta()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.respondido_at is not null then
    raise exception 'Este reclamo ya fue respondido.' using errcode = '22023';
  end if;
  if char_length(btrim(new.respuesta)) < 10 then
    raise exception 'Escribe la respuesta completa.' using errcode = '22023';
  end if;
  new.respondido_at := now();
  return new;
end $$;
drop trigger if exists tienda_reclamo_respuesta on public.tienda_reclamos;
create trigger tienda_reclamo_respuesta before update on public.tienda_reclamos
  for each row execute function private.tienda_reclamo_respuesta();
revoke all on function private.tienda_reclamo_respuesta() from public;

-- ---------------- Fotos de productos (bucket público "tienda") ----------------
do $do$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('tienda', 'tienda', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
    execute 'drop policy if exists tienda_fotos_insert on storage.objects';
    execute $p$create policy tienda_fotos_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'tienda' and (select private.is_superadmin()))$p$;
  end if;
end $do$;

-- ---------------- Catálogo público ----------------
create or replace function public.tienda_catalogo()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'activa', a.activa, 'nombre', a.nombre, 'razon_social', a.razon_social, 'ruc', a.ruc, 'direccion', a.direccion,
    'correo', a.correo, 'whatsapp', a.whatsapp, 'horario', a.horario, 'dias_cambio', a.dias_cambio,
    'envio_trujillo', a.envio_trujillo, 'envio_lima', a.envio_lima, 'envio_provincia', a.envio_provincia,
    'envio_gratis_desde', a.envio_gratis_desde,
    'entrega_trujillo', a.entrega_trujillo, 'entrega_lima', a.entrega_lima, 'entrega_provincia', a.entrega_provincia)
  || case when a.activa then jsonb_build_object('titular', a.titular, 'bajada', a.bajada,
    'productos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'slug', p.slug, 'nombre', p.nombre, 'resumen', p.resumen,
        'descripcion', p.descripcion, 'caracteristicas', p.caracteristicas, 'garantia', p.garantia, 'precio', p.precio,
        'fotos', p.fotos, 'arte', p.arte, 'detalle', p.detalle, 'stock', p.stock) order by p.orden, p.created_at)
      from public.tienda_productos p where p.estado = 'PUBLICADO'), '[]'::jsonb))
  else '{}'::jsonb end
  from public.tienda_ajustes a
$$;

-- ---------------- Crear pedido ----------------
-- p_id lo genera el navegador: si reintenta el mismo envío, recibe el mismo
-- pedido y no se duplica. p_items: [{producto_id, cantidad, detalle}]
create or replace function public.tienda_crear_pedido(
  p_id uuid, p_nombre text, p_celular text, p_zona text, p_pago text, p_direccion text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a           public.tienda_ajustes;
  v_ped       public.tienda_pedidos;
  v_prod      public.tienda_productos;
  v_nombre    text := btrim(coalesce(p_nombre, ''));
  v_celular   text := regexp_replace(coalesce(p_celular, ''), '[^0-9]', '', 'g');
  v_direccion text := btrim(coalesce(p_direccion, ''));
  v_items     jsonb := '[]'::jsonb;
  v_sub       numeric(10,2) := 0;
  v_envio     numeric(8,2);
  v_cant      integer;
  i           jsonb;
begin
  if p_id is null then
    raise exception 'Pedido inválido.' using errcode = '22023';
  end if;
  if char_length(v_celular) = 11 and left(v_celular, 2) = '51' then
    v_celular := substr(v_celular, 3);
  end if;

  -- Un pedido a la vez: el límite de envíos, el reintento y el stock quedan consistentes
  perform pg_advisory_xact_lock(hashtext('tienda_crear_pedido'));

  select * into v_ped from public.tienda_pedidos where id = p_id;
  if found then
    if v_ped.celular <> v_celular then
      raise exception 'Pedido inválido.' using errcode = '22023';
    end if;
    return jsonb_build_object('numero', v_ped.numero, 'subtotal', v_ped.subtotal, 'envio', v_ped.envio, 'total', v_ped.total);
  end if;

  select * into a from public.tienda_ajustes;
  if not coalesce(a.activa, false) then
    raise exception 'La tienda está cerrada por ahora.' using errcode = 'P0001';
  end if;
  if char_length(v_nombre) not between 2 and 80 then
    raise exception 'Escribe tu nombre.' using errcode = '22023';
  end if;
  if v_celular !~ '^9[0-9]{8}$' then
    raise exception 'Escribe un celular peruano de 9 dígitos que empiece con 9.' using errcode = '22023';
  end if;
  if p_zona is null or p_zona not in ('TRUJILLO', 'LIMA', 'PROVINCIA') then
    raise exception 'Elige la zona de envío.' using errcode = '22023';
  end if;
  if p_pago is null or p_pago not in ('YAPE', 'CONTRAENTREGA') then
    raise exception 'Elige cómo vas a pagar.' using errcode = '22023';
  end if;
  if p_pago = 'CONTRAENTREGA' and p_zona <> 'TRUJILLO' then
    raise exception 'El pago contraentrega solo está disponible en Trujillo.' using errcode = '22023';
  end if;
  if char_length(v_direccion) not between 5 and 200 then
    raise exception 'Escribe la dirección de entrega.' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Tu carrito está vacío.' using errcode = '22023';
  end if;
  if (select count(*) from public.tienda_pedidos t where t.celular = v_celular and t.created_at > now() - interval '1 day') >= 5 then
    raise exception 'Ya recibimos varios pedidos tuyos hoy. Escríbenos por WhatsApp.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.tienda_pedidos t where t.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Recibimos muchos pedidos. Inténtalo en un rato.' using errcode = 'P0001';
  end if;

  for i in select * from jsonb_array_elements(p_items) loop
    if coalesce(i ->> 'cantidad', '') !~ '^[1-9][0-9]?$' or coalesce(i ->> 'producto_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      raise exception 'Hay un producto inválido en el carrito.' using errcode = '22023';
    end if;
    v_cant := (i ->> 'cantidad')::integer;
    select * into v_prod from public.tienda_productos p
      where p.id = (i ->> 'producto_id')::uuid and p.estado = 'PUBLICADO' for update;
    if not found then
      raise exception 'Un producto de tu carrito ya no está disponible.' using errcode = 'P0001';
    end if;
    if v_prod.stock is not null then
      if v_prod.stock < v_cant then
        raise exception 'Solo quedan % de "%".', v_prod.stock, v_prod.nombre using errcode = 'P0001';
      end if;
      update public.tienda_productos set stock = stock - v_cant where id = v_prod.id;
    end if;
    v_sub := v_sub + v_prod.precio * v_cant;
    v_items := v_items || jsonb_build_object('producto_id', v_prod.id, 'nombre', v_prod.nombre, 'precio', v_prod.precio,
      'costo', v_prod.costo, 'cantidad', v_cant,
      'detalle', left(btrim(coalesce(i ->> 'detalle', '')), 300));
  end loop;

  v_envio := case when a.envio_gratis_desde is not null and v_sub >= a.envio_gratis_desde then 0
                  when p_zona = 'TRUJILLO' then a.envio_trujillo
                  when p_zona = 'LIMA' then a.envio_lima else a.envio_provincia end;

  insert into public.tienda_pedidos (id, nombre, celular, zona, pago, direccion, items, subtotal, envio, total)
  values (p_id, v_nombre, v_celular, p_zona, p_pago, v_direccion, v_items, v_sub, v_envio, v_sub + v_envio)
  returning * into v_ped;
  return jsonb_build_object('numero', v_ped.numero, 'subtotal', v_ped.subtotal, 'envio', v_ped.envio, 'total', v_ped.total);
end $$;

-- ---------------- Seguimiento ----------------
-- Pide número y celular, y nunca devuelve nombre ni dirección.
create or replace function public.tienda_consultar_pedido(p_numero text, p_celular text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero', p.numero, 'fecha', p.created_at, 'estado', p.estado, 'actualizado', p.updated_at, 'pago', p.pago, 'total', p.total,
    'productos', (select jsonb_agg(jsonb_build_object('nombre', i ->> 'nombre', 'cantidad', i -> 'cantidad')) from jsonb_array_elements(p.items) i))
  from public.tienda_pedidos p
  where p.numero::text = btrim(p_numero)
    and p.celular = right(regexp_replace(coalesce(p_celular, ''), '[^0-9]', '', 'g'), 9)
$$;

-- ---------------- Libro de Reclamaciones ----------------
-- p_id lo genera el navegador: reintentar no duplica la hoja.
create or replace function public.tienda_crear_reclamo(p_id uuid, p_datos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.tienda_reclamos;
  d jsonb := coalesce(p_datos, '{}'::jsonb);
  v_doc text := upper(btrim(coalesce(d ->> 'documento', '')));
begin
  if p_id is null then
    raise exception 'Hoja inválida.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('tienda_crear_reclamo'));
  select * into r from public.tienda_reclamos where id = p_id;
  if found then
    if r.documento <> v_doc then
      raise exception 'Hoja inválida.' using errcode = '22023';
    end if;
    return jsonb_build_object('numero', r.numero, 'fecha', r.created_at);
  end if;
  if (select count(*) from public.tienda_reclamos t where t.documento = v_doc and t.created_at > now() - interval '1 day') >= 10
     or (select count(*) from public.tienda_reclamos t where t.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Recibimos demasiados envíos. Escríbenos por correo o WhatsApp.' using errcode = 'P0001';
  end if;
  begin
    insert into public.tienda_reclamos (id, tipo, nombre, documento, domicilio, celular, correo, apoderado, bien, descripcion, monto, pedido, detalle, solicitud)
    values (p_id, d ->> 'tipo', btrim(d ->> 'nombre'), v_doc, btrim(d ->> 'domicilio'),
      regexp_replace(coalesce(d ->> 'celular', ''), '[^0-9]', '', 'g'), lower(btrim(d ->> 'correo')), btrim(coalesce(d ->> 'apoderado', '')),
      d ->> 'bien', btrim(d ->> 'descripcion'), nullif(btrim(coalesce(d ->> 'monto', '')), '')::numeric, btrim(coalesce(d ->> 'pedido', '')),
      btrim(d ->> 'detalle'), btrim(d ->> 'solicitud'))
    returning * into r;
  exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Revisa los datos: falta alguno o no es válido.' using errcode = '22023';
  end;
  return jsonb_build_object('numero', r.numero, 'fecha', r.created_at);
end $$;

revoke all on function public.tienda_consultar_pedido(text, text) from public;
revoke all on function public.tienda_crear_reclamo(uuid, jsonb) from public;
grant execute on function public.tienda_consultar_pedido(text, text) to anon, authenticated, service_role;
grant execute on function public.tienda_crear_reclamo(uuid, jsonb) to anon, authenticated, service_role;
revoke all on function public.tienda_catalogo() from public;
revoke all on function public.tienda_crear_pedido(uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.tienda_catalogo() to anon, authenticated, service_role;
grant execute on function public.tienda_crear_pedido(uuid, text, text, text, text, text, jsonb) to anon, authenticated, service_role;

-- ---------------- Catálogo inicial (BORRADOR) ----------------
-- El costo queda vacío a propósito: se llena con la cotización real del proveedor.
-- Potencia, batería y garantía se agregan cuando se conozca el modelo comprado.
insert into public.tienda_productos (slug, nombre, resumen, descripcion, precio, arte, detalle, orden) values
  ('mosquitero-plegable', 'Mosquitero plegable para cama', 'Cubre toda la cama para que duermas sin zancudos encima.',
   'Se abre sobre la cama y se pliega para guardarlo. Ayuda a protegerte de los zancudos mientras duermes.', 79, 'mosquitero', '', 1),
  ('raqueta-mata-zancudos', 'Raqueta mata zancudos recargable', 'Para los que ya entraron al cuarto.',
   'Se recarga y se usa sin insecticida. Mantenla fuera del alcance de los niños.', 25, 'raqueta', '', 2),
  ('ventilador-recargable-12', 'Ventilador recargable de 12"', 'De mesa, con batería: sigue funcionando si se va la luz.',
   'Úsalo enchufado o con su batería, en el cuarto, el puesto o la oficina.', 129, 'ventilador', '', 3),
  ('ventilador-de-cuello', 'Ventilador de cuello', 'Aire directo con las manos libres, para trabajar o caminar.',
   'Se apoya en el cuello y se recarga por USB.', 39.90, 'cuello', '', 4),
  ('ventilador-de-mano', 'Ventilador de mano', 'Entra en la mochila y se recarga por USB.',
   'Para el micro, la cola o la universidad.', 29.90, 'mano', '', 5),
  ('placa-nfc-negocios', 'Placa NFC + QR para tu negocio', 'Tu cliente acerca el celular y se abre tu página de reseñas, reservas o redes.',
   'Impresa con el nombre de tu negocio y configurada con tu enlace. Si el celular no tiene NFC, se usa el código QR.', 59, 'placa', 'Nombre de tu negocio y enlace que debe abrir', 6)
on conflict (slug) do nothing;

-- ---------------- Enlaces reservados (igual que Routes.RESERVED) ----------------
alter table public.tenants drop constraint if exists tenants_slug_no_reservado;
alter table public.tenants
  add constraint tenants_slug_no_reservado
  check (slug <> all (array[
    'admin', 'api', 'assets', 'barberos', 'bot', 'consultar-cita', 'crm', 'css', 'docs', 'galeria', 'index',
    'ingresar', 'js', 'landing', 'login', 'privacidad', 'reservalope', 'reservar', 'servicios', 'supabase',
    'tienda', 'tienda-admin', 'tienda-ayuda', 'tienda-reclamos', 'www'
  ]::text[]));
