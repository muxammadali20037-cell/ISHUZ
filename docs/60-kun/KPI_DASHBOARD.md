# KPI — haqiqiy va maqsad

Asos: 2026-12-12 (1-kun). Maqsad: 2027-02-09 (60-kun). Maqsadlar — missiya §20 dan, natija emas.

| KPI | 1-kun (haqiqiy) | 60 kunlik maqsad |
|---|---:|---:|
| Ro'yxatdan o'tganlar (profil) | 234 | 1 000 |
| — shundan 7 kunda | 204 | — |
| Haqiqiy ish beruvchilar (30 kunda vakansiya yaratgan, admin emas) | 7 | 100 |
| — shundan hozir faol vakansiyasi bor | 3 | — |
| Faol vakansiyalar | 6 | — |
| Ishchi e'lonlari | 136 | — |
| Haqiqiy e'lonlar jami (faol vakansiya + ishchi e'loni) | 142 | 300 |
| Arizalar, 30 kun | 26 | o'sishi |
| To'lovchi ish beruvchilar | 0 | 20+ |
| Tasdiqlangan pullik ochish | 0 | 100+ |
| Daromad | 0 so'm | birinchi haqiqiy daromad |
| Ochiq kritik xavfsizlik muammolari | 0 | 0 |
| Ochiq kritik prod xatolari | 0 | 0 |

## Qanday o'lchanadi (prod, faqat o'qish)

```sql
select
  (select count(*) from profiles) as profiles,
  (select count(*) from profiles where created_at > now() - interval '7 days') as profiles_7d,
  (select count(distinct owner_profile_id) from vacancies
     where created_at > now() - interval '30 days'
       and owner_profile_id not in (select profile_id from admin_users)) as real_employers_30d,
  (select count(*) from vacancies where status = 'active') as active_vacancies,
  (select count(*) from worker_profiles) as worker_listings,
  (select count(*) from applications where created_at > now() - interval '30 days') as applications_30d,
  (select count(distinct profile_id) from payments where status = 'paid' and provider is not null) as paying_profiles,
  (select count(*) from contact_unlocks where payment_id is not null) as paid_unlocks,
  (select coalesce(sum(amount), 0) from payments where status = 'paid' and provider is not null) as revenue_uzs;
```

Eslatma: 1-kundagi "ishchi e'lonlari" — `worker_profiles` jadvali (136). Faol/yashirin bo'linishi keyingi suratda qo'shiladi.

## Suratlar

| Sana | Profil | Real ish beruvchi (30 k) | Faol vakansiya | To'lovchi | Pullik ochish | Daromad |
|---|---:|---:|---:|---:|---:|---:|
| 2026-12-12 | 234 | 7 | 6 | 0 | 0 | 0 |
