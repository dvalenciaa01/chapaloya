-- ==========================================================================
-- Pruebas de la migración 33 (tienda). Requiere PostgreSQL 16 local con
-- supabase_stub.sql y las migraciones 1 a 32 aplicadas (SIN la 33):
--   psql -v ON_ERROR_STOP=1 -d reservalope_test -f supabase/tests/tienda_33.sql
-- NO ejecutar en Supabase.
-- ==========================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;
\ir ../migrations/20261229000033_tienda.sql
\ir ../migrations/20261229000033_tienda.sql
set client_min_messages = notice;

drop schema if exists qa cascade;
create schema qa;
grant usage on schema qa to public;
create function qa.ok(c boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(c, false) then raise exception 'FALLA: %', msg; end if;
  raise notice 'OK %', msg;
end $$;
create function qa.err(sql text) returns text language plpgsql as $$
begin execute sql; return null; exception when others then return sqlerrm; end $$;
-- Pedido de prueba: n placas de reseñas
create function qa.pedir(p_id uuid, n text, cel text default '987654321', zona text default 'LIMA', pago text default 'YAPE') returns jsonb language sql as $$
  select public.tienda_crear_pedido(p_id, 'Ana Pérez', cel, zona, pago, 'Av. Sol 123, Surco',
    jsonb_build_array(jsonb_build_object('producto_id', '00000000-0000-0000-0000-00000000b001', 'cantidad', n, 'precio', 1, 'detalle', 'Sol'))) $$;
grant execute on all functions in schema qa to public;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'super33@x.pe'), ('00000000-0000-0000-0000-0000000000a2', 'otro33@x.pe');
insert into public.profiles (id, email, name, role, tenant_id, barber_id, must_change_password) values
  ('00000000-0000-0000-0000-0000000000a1', 'super33@x.pe', 'Super', 'SUPERADMIN', null, null, false);

select qa.ok((select count(*) = 6 and bool_and(estado = 'BORRADOR') from public.tienda_productos), '6 productos en borrador, sin duplicar al repetir');
update public.tienda_productos set id = '00000000-0000-0000-0000-00000000b001', costo = 15 where slug = 'placa-nfc-negocios';

set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select qa.ok(public.tienda_catalogo() @> '{"activa": false, "nombre": "Chapaloya"}' and not public.tienda_catalogo() ? 'productos', 'cerrada: el catálogo no muestra nada');
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '1')$$) like 'La tienda está cerrada%', 'cerrada: no acepta pedidos');
select qa.ok(qa.err($$select * from public.tienda_productos$$) like '%permission denied%', 'anon no lee productos (costos)');
select qa.ok(qa.err($$select * from public.tienda_pedidos$$) like '%permission denied%', 'anon no lee pedidos');
reset role;

select qa.ok(qa.err($$update public.tienda_ajustes set activa = true, whatsapp = '911222333'$$) like '%tienda_activa_completa%', 'no se abre sin datos del vendedor');
select qa.ok(qa.err($$update public.tienda_ajustes set ruc = '12345678901'$$) like '%ruc%', 'rechaza un RUC inválido');
select qa.ok(qa.err($$update public.tienda_productos set fotos = array['javascript:alert(1)']$$) like '%fotos%', 'las fotos solo pueden ser https');
select qa.ok(qa.err($$update public.tienda_productos set fotos = array['https://a.pe/1.jpg', 'https://a.pe/2.jpg']$$) is null, 'acepta varias fotos');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', false);
update public.tienda_ajustes set whatsapp = '999999999';
select qa.ok((select count(*) from public.tienda_productos) = 0, 'otro usuario no ve productos');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
select qa.ok((select whatsapp from public.tienda_ajustes) = '', 'otro usuario no cambia ajustes');
update public.tienda_ajustes set whatsapp = '911222333', razon_social = 'Prueba', ruc = '10123456789', direccion = 'Trujillo', correo = 'a@b.pe', activa = true, envio_gratis_desde = 99;
update public.tienda_productos set estado = 'PUBLICADO', stock = 5 where slug = 'placa-nfc-negocios';
reset role;

set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select qa.ok(jsonb_array_length(public.tienda_catalogo() -> 'productos') = 1, 'abierta: solo lo publicado');
select qa.ok(public.tienda_catalogo()::text not like '%costo%', 'el catálogo nunca trae el costo');
select qa.ok(qa.pedir('00000000-0000-0000-0000-00000000c001', '1') @> '{"subtotal": 59, "envio": 15, "total": 74}', 'el precio lo pone el servidor, no el navegador');
select qa.ok(qa.pedir('00000000-0000-0000-0000-00000000c001', '1') @> '{"total": 74}', 'reintentar devuelve el mismo pedido');
select qa.ok(qa.err($$select qa.pedir('00000000-0000-0000-0000-00000000c001', '1', '911111111')$$) = 'Pedido inválido.', 'otro celular no lee un pedido ajeno');
select qa.ok(qa.pedir('00000000-0000-0000-0000-00000000c002', '2', '+51 987 654 321', 'PROVINCIA') @> '{"envio": 0, "total": 118}', 'envío gratis desde el monto configurado');
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '3')$$) like 'Solo quedan 2%', 'no vende más que el stock');
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '-1')$$) like 'Hay un producto inválido%', 'rechaza cantidad negativa');
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '1', '123')$$) like 'Escribe un celular%', 'rechaza celular inválido');
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '1', '987654322', null)$$) like 'Elige la zona%', 'rechaza zona vacía');
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '1', '987654322', 'LIMA', 'CONTRAENTREGA')$$) like 'El pago contraentrega%', 'contraentrega solo en Trujillo');
select qa.ok(qa.pedir('00000000-0000-0000-0000-00000000c003', '1', '987654323', 'TRUJILLO', 'CONTRAENTREGA') @> '{"envio": 7, "total": 66}', 'contraentrega en Trujillo');
reset role;
select qa.ok((select count(*) = 3 from public.tienda_pedidos) and (select stock = 1 from public.tienda_productos where slug = 'placa-nfc-negocios'), '3 pedidos y stock descontado una vez por pedido');

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
select qa.ok(qa.err($$update public.tienda_pedidos set total = 1$$) like '%permission denied%', 'los importes no se editan');
update public.tienda_pedidos set estado = 'CANCELADO' where id = '00000000-0000-0000-0000-00000000c002';
select qa.ok((select stock = 3 from public.tienda_productos where slug = 'placa-nfc-negocios'), 'cancelar devuelve el stock');
select qa.ok(qa.err($$update public.tienda_pedidos set estado = 'NUEVO' where id = '00000000-0000-0000-0000-00000000c002'$$) like 'Un pedido cancelado%', 'un cancelado no se reabre');
reset role;

set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select qa.ok(public.tienda_consultar_pedido('1001', '+51 987654321') @> '{"numero": 1001, "estado": "NUEVO", "total": 74}'
  and public.tienda_consultar_pedido('1001', '987654321')::text !~ 'Ana|Surco|costo', 'seguimiento sin nombre, dirección ni costo');
select qa.ok(public.tienda_consultar_pedido('1001', '900000000') is null, 'seguimiento exige el celular del pedido');
create function pg_temp.recl(extra jsonb) returns jsonb language sql as $$ select '{"tipo":"RECLAMO","nombre":"Ana Pérez","documento":"12345678","domicilio":"Av. Sol 123","celular":"987654321","correo":"ana@b.pe","bien":"PRODUCTO","descripcion":"Placa","monto":"59","detalle":"Llegó rota y no abre el enlace","solicitud":"Cambio del producto"}'::jsonb || extra $$;
select qa.ok(public.tienda_crear_reclamo('00000000-0000-0000-0000-00000000d001', pg_temp.recl('{}')) @> '{"numero": 1}'
  and public.tienda_crear_reclamo('00000000-0000-0000-0000-00000000d001', pg_temp.recl('{}')) @> '{"numero": 1}', 'reclamo registrado una sola vez');
select qa.ok(qa.err($$select public.tienda_crear_reclamo('00000000-0000-0000-0000-00000000d001', pg_temp.recl('{"documento":"87654321"}'))$$) = 'Hoja inválida.', 'otro documento no lee una hoja ajena');
select qa.ok(qa.err($$select public.tienda_crear_reclamo(gen_random_uuid(), pg_temp.recl('{"correo":"x"}'))$$) like 'Revisa los datos%', 'rechaza un reclamo incompleto');
select qa.ok(qa.err($$select * from public.tienda_reclamos$$) like '%permission denied%', 'anon no lee reclamos');
reset role;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
select qa.ok(qa.err($$delete from public.tienda_reclamos$$) like '%permission denied%' and qa.err($$update public.tienda_reclamos set detalle = 'cambiado aqui'$$) like '%permission denied%', 'un reclamo no se borra ni se edita');
update public.tienda_reclamos set respuesta = 'Te enviaremos una placa nueva.';
select qa.ok((select respondido_at is not null from public.tienda_reclamos), 'se responde con fecha');
select qa.ok(qa.err($$update public.tienda_reclamos set respuesta = 'Otra respuesta distinta'$$) like '%ya fue respondido%', 'la respuesta no se cambia');
reset role;

insert into public.tienda_pedidos (id, nombre, celular, zona, pago, direccion, items, subtotal, envio, total)
select gen_random_uuid(), 'Ana', '987654321', 'LIMA', 'YAPE', 'Av. Sol 1', '[]', 1, 0, 1 from generate_series(1, 3);
set role anon;
select qa.ok(qa.err($$select qa.pedir(gen_random_uuid(), '1')$$) like 'Ya recibimos varios%', 'máximo 5 pedidos por celular al día');
reset role;
select set_config('request.jwt.claims', '', false);

drop schema qa cascade;
truncate public.tienda_pedidos, public.tienda_reclamos;
delete from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
delete from auth.users where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2');
\echo 'tienda_33: todas las pruebas pasaron'
