<div align="center">

```
              _
  _ __   __ _(_)_ __ __  ___   _ ____
 | '_ \ / _` | | '_ \ \/ / | | |_  /
 | | | | (_| | | | | |>  <| |_| |/ /
 |_| |_|\__, |_|_| |_/_/\_\__,_/___|
        |___/
```

### Loyihangiz tayyor. Server tayyor. Domen ham bor.<br>Faqat o'rtada Nginx config yetishmayapti.

**Nginx config'ni o'zi yozib beradigan, o'zbekcha gapiradigan CLI.**

![npm](https://img.shields.io/npm/v/nginxuz)
![litsenziya](https://img.shields.io/badge/litsenziya-MIT-green)
![node](https://img.shields.io/badge/node-%3E%3D16-blue)
![kutubxonalar](https://img.shields.io/badge/tashqi%20kutubxonalar-0-orange)
![til](https://img.shields.io/badge/til-o'zbekcha-1f6feb)

</div>

---

## Tanish holatmi?

Soat tungi 2. Loyiha `localhost:3000` da a'lo ishlayapti. Serverga yukladingiz, domen sotib oldingiz. Brauzerda domenni ochasiz va...

> **502 Bad Gateway**

Keyin boshlanadi: Stack Overflow'dan nusxa olingan config, qayerdadir tushib qolgan `;`, «nega rasm yuklanmayapti?» (javob: `client_max_body_size`), «nega socket uzilib qolyapti?» (javob: `Upgrade` sarlavhasi), va oxirida `nginx -t` chiqargan, hech narsa tushunib bo'lmaydigan qizil yozuv.

**nginxuz** shu kechani 30 soniyaga qisqartiradi.

## Qanday ishlaydi

To'rtta savol. Hammasi o'zbek tilida.

```
$ sudo nginxuz

[1/4] Nginx
✓ Nginx o'rnatilgan: /usr/sbin/nginx

[2/4] Loyiha porti
? Loyihangiz qaysi portda ishlayapti? (masalan: 3000): 3000
✓ 3000-portda loyiha ishlab turibdi (HTTP javob: 200)

[3/4] Domen
? Domen nomini kiriting (masalan: example.uz): example.uz
✓ example.uz shu serverga yo'naltirilgan (203.0.113.10)
✓ www.example.uz ham shu serverga qaragan — u ham qo'shiladi

[4/4] Fayl yuklash hajmi
? Saytga yuklanadigan fayl eng ko'pi bilan necha MB bo'lsin? [10]: 50

✓ Sozlama yozildi va sinovdan o'tdi
✓ Nginx qayta yuklandi

✓ Tayyor!
  Saytingiz:      http://example.uz
  Sozlama fayli:  /etc/nginx/sites-available/example.uz.conf
```

Bo'ldi. Sayt ochiq.

## Yozishdan oldin nimalarni tekshiradi

| | Savol | Javob «yo'q» bo'lsa |
|---|---|---|
| 🧱 | Nginx o'rnatilganmi? | Rozi bo'lsangiz eng so'nggi barqaror versiyasini o'zi o'rnatadi |
| ⏫ | Nginx eskirmaganmi? | Eskirgan bo'lsa yangilashni taklif qiladi; mavjud saytlar va sozlamalar saqlanadi |
| 🔌 | Portda rostdan loyiha ishlayaptimi? | «Avval loyihani ishga tushiring» deydi va kutib turadi |
| 🌍 | Domen shu serverga qaraganmi? | Server IP'sini va DNS'ga aynan nima yozish kerakligini ko'rsatadi |
| 📦 | Qancha katta fayl yuklanadi? | 10 MB deb oladi |
| 🧪 | Yozilgan config to'g'rimi? | Nginx'ning o'zida sinaydi; o'tmasa — hech narsani buzmasdan bekor qiladi |

DNS sozlanmagan bo'lsa, taxmin qilib o'tirmaysiz — tayyor javob chiqadi:

```
✗ api.example.uz hali bu serverga yo'naltirilmagan.

  Bu serverning IP manzili:  203.0.113.10

  Domenni sotib olgan joyingizda (yoki Cloudflare'da) example.uz ning
  DNS bo'limiga kiring va shu yozuvni qo'shing:

      Tur (Type):       A
      Nom (Name/Host):  api
      Qiymat (Value):   203.0.113.10
      TTL:              Auto (yoki 300)
```

## Eng yaxshi joyi: xato qilishdan qo'rqmang

Config sizniki. Yo'li beriladi, ochib xohlagancha o'zgartiring:

```bash
sudo nano /etc/nginx/sites-available/example.uz.conf
sudo nginxuz tekshir
```

Hammasi joyida bo'lsa — o'zgarishlaringiz kuchga kiradi:

```
✓ example.uz — qo'lda o'zgartirilgan, xato yo'q
✓ Nginx qayta yuklandi — o'zgarishlar kuchga kirdi
```

Bitta `;` tushib qolgan bo'lsa-chi? Sayt yiqilmaydi. nginxuz xatoni ko'rsatadi, buzilgan faylni chetga olib qo'yadi va config'ni **qaytadan, boshidan oxirigacha to'g'ri yozib beradi**:

```
✗ example.uz: faylda xato bor edi
  │ [emerg] unknown directive "proxy_http_versiya" in /etc/nginx/sites-enabled/example.uz.conf:35
✓ example.uz sozlamasi qaytadan to'liq yozildi
  Buzilgan nusxa saqlab qo'yildi: /etc/nginxuz/zaxira/example.uz.conf.2026-12-05T07-20-47
✓ Nginx qayta yuklandi — o'zgarishlar kuchga kirdi
```

Faylni butunlay o'chirib yuborgan bo'lsangiz ham — qaytadan yaratadi. Xato boshqa, nginxuz yaratmagan faylda bo'lsa — ko'rsatadi, lekin birovning fayliga qo'l tekkizmaydi.

## O'rnatish

Serverda [Node.js](https://nodejs.org) 16+ bo'lsa bas:

```bash
sudo npm install -g nginxuz
```

Keyin:

```bash
sudo nginxuz
```

`sudo` yozishni unutsangiz ham mayli — o'zi parol so'rab oladi.

nginxuz'ning o'zi ham eskirib qolmaydi: yangi versiyasi chiqsa, ishga tushganda «yangilansinmi?» deb so'raydi. «Ha» desangiz — o'zi yangilanadi, «yo'q» desangiz — bezovta qilmay ishini davom ettiradi.

## Buyruqlar

```
nginxuz                   yangi saytni sozlash
nginxuz tekshir           sozlamalarni tekshirish, buzilganini tuzatish
nginxuz royxat            sozlangan saytlar va config yo'llari
nginxuz ochir <domen>     sayt sozlamasini o'chirish
nginxuz ssl <domen>       bepul HTTPS (Let's Encrypt, faqat Linux)
nginxuz yangila           Nginx'ni eng so'nggi versiyaga yangilash (faqat Linux)
nginxuz yordam            yordam
```

Savol-javobsiz, bitta qatorda (CI va skriptlar uchun):

```bash
sudo nginxuz --port 3000 --domain example.uz --upload 50 --yes
```

## Ichida nima yoziladi

Config'da sehr yo'q — har bir qatori o'zbekcha izohlangan, o'qib o'rgansa bo'ladi:

```nginx
server {
    listen 80;
    server_name example.uz www.example.uz;

    # Yuklanadigan faylning eng katta hajmi (megabayt)
    client_max_body_size 50m;

    # Barcha so'rovlar 3000-portdagi loyihangizga uzatiladi
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;

        # Loyihangiz mijozning haqiqiy manzilini bilishi uchun
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
    }
}
```

## Qayerda ishlaydi

| | Linux | Windows |
|---|:---:|:---:|
| Config yozish, tekshirish, tuzatish | ✅ | ✅ |
| Nginx'ni avtomatik o'rnatish va yangilash | ✅ | — (yo'riqnoma beradi) |
| Bepul HTTPS | ✅ | — |

Windows'da Nginx'ni [nginx.org](https://nginx.org/en/download.html) dan yuklab `C:\nginx` ga oching. Boshqa joyda bo'lsa, `NGINXUZ_NGINX` o'zgaruvchisiga `nginx.exe` yo'lini yozing.

<details>
<summary><b>Halol gap: nima sinalgan, nima yo'q</b></summary>

<br>

**Sinalgan** (toza Debian 12 va Ubuntu 26.04 konteynerlarida, Windows'da haqiqiy `nginx.exe` bilan): o'rnatish, eski Nginx'ni 1.30 ga yangilash (mavjud saytlar saqlangan holda), proxy, WebSocket, fayl hajmi chegarasi (limitdan katta fayl → 413), buzilgan config'ni qayta yozish, o'chirilgan faylni tiklash, sudo orqali ishga tushish, certbot'ni o'rnatish.

**Hali haqiqiy sharoitda sinalmagan:**

- Nginx'ni systemd ostida ishlab turgan jonli serverda yangilash (konteynerlarda systemd yo'q). Muhim serverda avval zaxira oling;
- `nginxuz ssl` — sertifikat olingandan keyingi qadamlar;
- `dnf`, `yum`, `pacman`, `zypper`, `apk` orqali o'rnatish. Eng so'nggi versiya rasmiy nginx.org omboridan faqat Debian va Ubuntu'da olinadi, boshqa tizimlarda tizim omboridagi versiya o'rnatiladi.

Qo'shimcha Nginx modullari (`modules-enabled`) bor serverlarda nginxuz ataylab ehtiyot bo'ladi: faqat tizim omboridagi versiyagacha yangilaydi.

Shulardan birini sinab ko'rsangiz — natijasini issue qilib yozing, katta yordam bo'ladi.

</details>

<details>
<summary><b>Bilib qo'ygan yaxshi</b></summary>

<br>

- Internetga uchta joyga so'rov ketadi: serverning tashqi IP manzili uchun `api.ipify.org`, Nginx'ning so'nggi versiyasi uchun `nginx.org`, nginxuz'ning so'nggi versiyasi uchun `registry.npmjs.org`. Hech qanday ma'lumotingiz yuborilmaydi.
- Cloudflare'da «Proxied» (to'q sariq bulutcha) yoqilgan bo'lsa, DNS tekshiruvi «boshqa manzilga qaragan» deydi. Bu normal — «Baribir davom et»ni tanlang.
- nginxuz o'z ma'lumotlarini `/etc/nginxuz/` da (Windows: `%ProgramData%\nginxuz\`) saqlaydi. Config'ni qayta yozib bera olishining siri shu.
- Hozircha faqat Nginx. Apache — keyingi rejalarda.

</details>

## Hissa qo'shing

Kod ataylab sodda yozilgan: tashqi kutubxona yo'q, o'zgaruvchilar ham o'zbekcha (`portTekshir`, `saytYoz`, `tekshirVaTuzat`). Ochib o'qing — tushunasiz.

```bash
git clone https://github.com/ilhomjon-iskandarov/nginx
cd nginx
npm test
```

Xato topdingizmi, g'oyangiz bormi, matnda imlo xatosi ko'rdingizmi — issue yoki pull request oching. Kichik hissa ham hissa.

## Litsenziya

[MIT](LICENSE) — oling, ishlating, o'zgartiring.

<div align="center">
<br>

**Config yozishga emas, loyihaga vaqt sarflang.**

</div>
