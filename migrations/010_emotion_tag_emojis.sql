-- Atualiza tags de emoção legadas (sem emoji) para a forma canônica.
update ratings
set emotion_tags = array(
  select case t
    when 'hilário' then 'hilário 🤪'
    when 'tenso' then 'tenso 😰'
    when 'previsível' then 'previsível 🫩'
    when 'obra-prima' then 'obra-prima 🤌'
    when 'meia-boca' then 'meia-boca 🫥'
    when 'vale a pena' then 'vale a pena 🙃'
    when 'choraminguei' then 'choraminguei 😭'
    when 'surreal' then 'surreal 🤯'
    when 'irritante' then 'irritante 😠'
    when 'viciante' then 'viciante 🫙'
    else t
  end
  from unnest(emotion_tags) as t
)
where emotion_tags && array[
  'hilário',
  'tenso',
  'previsível',
  'obra-prima',
  'meia-boca',
  'vale a pena',
  'choraminguei',
  'surreal',
  'irritante',
  'viciante'
]::text[];
