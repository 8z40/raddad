# نشر ردّاد على AWS (منطقة الإمارات me-central-1)

> **هذا خيار واحد للاستضافة الدائمة، مو قرار نهائي.** في البداية ممكن نجرب على سيرفر مجاني: الطريقة والتنبيهات في [`LAUNCH.md`](LAUNCH.md) في القسم ٦ «البداية على سيرفر مجاني، والنقل لسيرفر مدفوع».

الهدف: كل بيانات المحلات والزبائن تبقى داخل الخليج، في منطقة **Middle East (UAE) / me-central-1**.

## الصورة العامة

```
الزبون / صاحب المحل
      │ HTTPS
      ▼
Application Load Balancer  (شهادة ACM لـ app.<الدومين>)
      │
      ▼
ECS Fargate: حاوية ردّاد (الصورة من ECR، المنفذ 3000)
      │
      ▼
RDS PostgreSQL 17  (شبكة خاصة، بدون وصول من الإنترنت)
```

الأسرار (رابط قاعدة البيانات وبيانات الإيميل) تنحفظ في **Secrets Manager**، وتتحقن في الحاوية كمتغيرات بيئة.

> **قبل ما تبدأ:** افتح [قائمة الخدمات حسب المنطقة](https://aws.amazon.com/about-aws/global-infrastructure/regional-product-services/) وتأكد إن ECS Fargate و RDS و SES متوفرة في me-central-1.
> - **لو SES مو متوفر هناك:** استخدم SES من منطقة ثانية، أو أي مزوّد SMTP. وقتها نص رسالة تغيير كلمة المرور بس هو اللي يطلع برّا الإمارات.
> - **بديل أبسط من ECS:** Elastic Beanstalk (Docker) صار متوفر في الإمارات من يونيو 2025.

## ١. اللي تحتاجه من حسابك
- حساب AWS، وتختار المنطقة **me-central-1** فوق يمين الكونسول.
- دومين (ما انحسم، والأمثلة تحت تكتبه `<دومينك>`). التطبيق يكون على `app.<دومينك>`، والموقع التسويقي على الدومين الرئيسي.
- AWS CLI و Docker على جهازك.

## ٢. قاعدة البيانات (RDS)
1. من RDS سوّ قاعدة بهذي الإعدادات:
   - **Create database:** PostgreSQL 17، و Template: Production، أو Free tier/Dev وقت التجربة.
   - **الحجم:** `db.t4g.micro` يكفي للتجربة، و 20 GB gp3 مع Storage autoscaling.
   - **Multi-AZ:** فعّله لما يصير عندك محلات تدفع.
   - **Public access: No.** القاعدة تكون في نفس الـ VPC مع الحاوية.
   - **النسخ الاحتياطي:** فعّل Automated backups لمدة 7 أيام على الأقل، و Encryption.
   - **اسم القاعدة:** `raddad`. واسم المستخدم مثلاً `raddad_app`، وكلمة مرور قوية تخليها في Secrets Manager.
2. رابط الاتصال يكون بهذا الشكل، و **`sslmode=require`** إلزامي:
   ```
   postgresql://raddad_app:<كلمة المرور>@<endpoint>.me-central-1.rds.amazonaws.com:5432/raddad?schema=public&sslmode=require
   ```

## ٣. صورة التطبيق (ECR)
```powershell
aws ecr create-repository --repository-name raddad --region me-central-1
```
```powershell
aws ecr get-login-password --region me-central-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.me-central-1.amazonaws.com
```
```powershell
docker build -t raddad .
```
```powershell
docker tag raddad <ACCOUNT_ID>.dkr.ecr.me-central-1.amazonaws.com/raddad:v1
```
```powershell
docker push <ACCOUNT_ID>.dkr.ecr.me-central-1.amazonaws.com/raddad:v1
```

## ٤. الأسرار (Secrets Manager)

سوّ سرّ واحد اسمه `raddad/prod` فيه هذي المفاتيح:

| المفتاح | القيمة |
|---|---|
| `DATABASE_URL` | الرابط من الخطوة ٢ |
| `SMTP_URL` | مثلاً `smtps://USER:PASS@email-smtp.<المنطقة>.amazonaws.com:465` |

وهذي متغيرات عادية مو أسرار، تنحط في الـ Task definition:

| المتغير | القيمة |
|---|---|
| `APP_URL` | `https://app.<دومينك>`، **إلزامي**: الباركود في الملصقات المطبوعة يعتمد عليه، فلا تغيّره بعد ما تطبع |
| `MAIL_FROM` | `ردّاد <no-reply@<دومينك>>` |
| `TRUSTED_PROXIES` | `1` لو ALB بس، و `2` لو حطيت CloudFront قدّامه |

## ٥. التشغيل (ECS Fargate)
1. **Cluster:** سوّ Cluster جديد من نوع Fargate.
2. **Task definition:**
   - 0.5 vCPU و 1 GB RAM.
   - المنفذ 3000.
   - الصورة من ECR.
   - المتغيرات والأسرار من الخطوة ٤، والأسرار تنضاف بـ `valueFrom` من Secrets Manager.
   - السجلات تروح CloudWatch Logs.
3. **Service:** خلّ Desired tasks = 1 في البداية، وحطه خلف Application Load Balancer:
   - Listener على 443 بشهادة **ACM**، مجانية، لـ `app.<دومينك>`.
   - Listener على 80 يحوّل لـ 443.
   - Health check path: **`/api/health`**. يرجّع 200 لما التطبيق واصل لقاعدة البيانات.
4. **Security groups:**
   - الـ ALB يستقبل 80 و 443 من الإنترنت.
   - الحاوية تستقبل 3000 من الـ ALB بس.
   - RDS يستقبل 5432 من الحاوية بس.
5. **DNS:** وجّه `app.<دومينك>` للـ ALB، بسجل CNAME أو Alias في Route 53.

**كل ما تشتغل الحاوية تطبّق تعديلات قاعدة البيانات الجديدة بنفسها** (`prisma migrate deploy`)، وبعدها تشغّل الموقع.

> **مهم:** خلّ عدد الحاويات **١** لين ننقل «حد المحاولات» من ذاكرة السيرفر إلى Redis أو قاعدة البيانات. مع أكثر من حاوية، كل وحدة تعدّ لحالها.

## ٦. الإيميل (SES)
1. وثّق الدومين في SES، وأضف سجلات DKIM في الـ DNS.
2. اطلب **الخروج من وضع Sandbox**. بدونه SES يرسل بس لإيميلات موثّقة.
3. سوّ SMTP credentials وحطها في `SMTP_URL`.

## ٧. بعد النشر: تأكد
- `https://app.<دومينك>/api/health` يرجّع `{"ok":true}`.
- سجّل محل تجريبي، اطبع الملصق، امسحه بجوال، اختم، وجرّب «نسيت كلمة المرور».
- **تفعيل اشتراك يدوي** بالتحويل البنكي، لين تجهز بوابة الدفع. شغّله من الكونسول عن طريق ECS Exec داخل الحاوية:
  ```
  node scripts/activate.mjs <إيميل المحل> monthly <رقم التحويل>
  ```

## ٨. تحديث نسخة جديدة
1. `docker build` ثم `docker tag` برقم جديد، مثلاً `v2`، ثم `docker push`.
2. حدّث الـ Task definition بالصورة الجديدة، وسوّ **Update service**.
3. ECS يشغّل الحاوية الجديدة، ولما يمرّ الـ health check يوقف القديمة، فما ينقطع الموقع.

## التكلفة التقريبية شهرياً (للتجربة، تقدير)
- **RDS:** `db.t4g.micro` بدون Multi-AZ.
- **Fargate:** حاوية وحدة 0.5 vCPU / 1 GB.
- **ALB:** عليه رسوم ثابتة بالساعة.
- **الباقي قليل:** Secrets Manager و CloudWatch و ECR.

راجع الأسعار الحالية لمنطقة me-central-1 في [حاسبة AWS](https://calculator.aws/) قبل ما تقرر.

## التطوير على جهازك
```powershell
npm run db:up
```
```powershell
npx prisma migrate deploy
```
```powershell
npm run db:seed
```
```powershell
npm run dev
```
قاعدة البيانات المحلية تشتغل في Docker على المنفذ **5433**، والرابط في `.env.example`.

لما تغيّر `prisma/schema.prisma`، سوّ:
```powershell
npx prisma migrate dev --name <وصف التغيير>
```
