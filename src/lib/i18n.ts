/**
 * The app's two languages and their text. Pure, so server code can import it too.
 * The React side — the preference, the hook — lives in i18n-client.ts.
 */

/** The app's languages. English is the default, Indonesian the other choice. */
export type Language = "en" | "id"

export const DEFAULT_LANGUAGE: Language = "en"

/** English text, the source of truth. `{name}` is a placeholder filled by vars. */
const en = {
  "app.name": "Fala Assistance",

  "lang.label": "Language",

  "common.back": "Back to chat",
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.delete": "Delete",
  "common.close": "Close",
  "common.retry": "Try again",
  "common.running": "Running…",
  "common.done": "Done",
  "common.failed": "Failed",
  "common.unfinished": "Not finished",

  "chat.empty.title": "How can I help?",
  "chat.empty.subtitle": "I can look at images, read web pages, calculate, and check the time.",
  "chat.suggestion.write.label": "Write",
  "chat.suggestion.write.prompt": "Help me write a short, polite sick-leave message for work",
  "chat.suggestion.explain.label": "Explain",
  "chat.suggestion.explain.prompt": "Explain how inflation works with everyday examples",
  "chat.suggestion.plan.label": "Plan",
  "chat.suggestion.plan.prompt": "Make a healthy weekly meal plan on a budget of IDR 300 thousand",
  "chat.suggestion.calculate.label": "Calculate",
  "chat.suggestion.calculate.prompt": "Calculate the mortgage installment for IDR 500 million at 7% a year over 15 years",
  "chat.sidebar.conversations": "Conversations",
  "chat.sidebar.new": "New chat",
  "chat.sidebar.openList": "Open the conversation list",
  "chat.sidebar.pickOrDelete": "Pick or delete saved conversations",
  "chat.sidebar.install": "Install app",
  "chat.sidebar.personalization": "Personalization",
  "chat.sidebar.providers": "AI providers",

  "settings.title": "Settings",

  "toast.dismiss": "Dismiss notification",
  "conversations.deleted": "Conversation deleted",
  "providers.savedToast": "Provider saved",
  "providers.deletedToast": "Provider deleted",
  "chat.footer.total": "Conversation total: {usage}",
  "chat.footer.totalShort": "Total {usage}",
  "chat.footer.disclaimer": "AI can make mistakes. Check important info.",

  "composer.send": "Send",
  "composer.thinking.default.name": "Default",
  "composer.thinking.default.description": "Follows the model's own setting",
  "composer.thinking.default.for": "This model's default: {level}",
  "composer.thinking.off.name": "Off",
  "composer.thinking.off.description": "Answers right away, fastest",
  "composer.thinking.low.name": "Low",
  "composer.thinking.low.description": "Brief thinking",
  "composer.thinking.high.name": "High",
  "composer.thinking.high.description": "More thorough, slower",
  "composer.thinking.max.name": "Max",
  "composer.thinking.max.description": "The most thorough and most expensive",
  "composer.thinking.aria": "Thinking level",
  "composer.group.builtIn": "Built-in",
  "composer.price": "{prompt} in, {completion} out / 1M tokens",
  "composer.limit": "The message has reached the limit of {n} characters. The rest of the text is left out.",
  "composer.visionProblem": "This model cannot see images. Pick another model or remove them.",
  "composer.imageAlt": "Image {n}",
  "composer.removeImage": "Remove image {n}",
  "composer.placeholder": "Write a message",
  "composer.inputAria": "Message",
  "composer.addImage": "Add image",
  "composer.addImageTip": "Add an image, or paste it into the message box",
  "composer.noVisionTip": "This model cannot see images",
  "composer.scan": "Scan receipt",
  "composer.scanTip": "Scan a receipt",

  "conversations.saveFailed":
    "Browser storage is full, so the latest changes are not saved. Delete some conversations.",
  "conversations.empty": "Conversations will be saved in this browser.",
  "conversations.search": "Search conversations",
  "conversations.clearSearch": "Clear the search",
  "conversations.noMatch": "No conversation title matches.",
  "conversations.deleteOne": "Delete conversation: {title}",

  "status.writing": "Writing",
  "status.web": "Searching the web",
  "status.reading": "Reading a page",
  "status.calculate": "Calculating",
  "status.time": "Checking the time",
  "status.tool": "Running a tool",
  "status.thinking1": "Thinking",
  "status.thinking2": "Thinking a bit more",
  "status.thinking3": "Thinking deeper",
  "status.thinking4": "Thinking it through",

  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "System",
  "theme.aria": "Theme",

  "attach.attach": "Attach",
  "attach.addImage": "Add image",
  "attach.scan": "Scan receipt",
  "attach.noVision": "This model cannot see images.",

  "receipt.aria": "Receipt scan result",
  "receipt.title": "Scan receipt",
  "receipt.close": "Close the scan result",
  "receipt.scanning": "Reading the receipt",
  "receipt.merchant": "Merchant",
  "receipt.date": "Date",
  "receipt.total": "Total",
  "receipt.currency": "Currency",
  "receipt.category": "Category",
  "receipt.items": "Items",
  "receipt.item": "Item",
  "receipt.qty": "Qty",
  "receipt.unitPrice": "Unit price",
  "receipt.add": "Add an item",
  "receipt.removeItem": "Delete item: {name}",
  "receipt.notSaved": "This result is not saved.",

  "image.unavailable": "Image unavailable",
  "image.open": "Open the image",
  "image.alt": "Image you sent",

  "delete.deleted": "Deleted",
  "delete.kept": "Deletion canceled",
  "delete.confirm": "Yes, delete",

  "reasoning.title": "Thinking process",

  "tool.arguments": "Arguments",
  "tool.result": "Result",

  "process.thinking": "thinking",
  "process.searches": "{n} web searches",
  "process.pages": "{n} pages",
  "process.others": "{n} other tools",
  "process.failed": "{n} failed",
  "process.steps": "{n} steps",

  "messages.newest": "To the latest message",
  "messages.note.none": "The model gave no answer.",
  "messages.note.length": "The answer was cut off at the length limit.",
  "messages.note.maxSteps": "The agent stopped after reaching the limit of 5 steps.",
  "messages.note.stopped": "The answer was stopped.",

  "reply.regenerate": "Regenerate the answer",
  "reply.copy": "Copy",
  "reply.copied": "Copied",
  "reply.copyReady": "Ready to copy",
  "reply.copyText": "text",
  "reply.stop": "Stop",
  "reply.sendDeep": "Send, hold to think deeper",
  "reply.send": "Send",

  "websearch.query": "Searching “{q}”",
  "websearch.searching": "Searching the web",
  "websearch.read": "{n} sites read",
  "websearch.more": "Show {n} more sources",

  "pagereads.reading": "Reading {host}",
  "pagereads.page": "page",
  "pagereads.readingMany": "Reading {n} pages",
  "pagereads.read": "{n} pages read",

  "citation.source": "Source {n}: {host}",

  "install.banner.aria": "Install the app",
  "install.banner.title": "Install {name}",
  "install.banner.subtitle": "Open it from the home screen, full screen like an app.",
  "install.banner.how": "How",
  "install.banner.install": "Install",
  "install.steps.title": "Install on the home screen",
  "install.steps.subtitle": "{name} gets its own icon and opens full screen, without a browser bar.",
  "install.steps.step": "Step {n}: ",
  "install.steps.safari": "Open this page in <strong>Safari</strong> first. The browser inside another app cannot install it.",
  "install.steps.share": "Tap <strong>Share</strong> in the Safari bar. If it is not visible, tap the more button first.",
  "install.steps.add": "Scroll down, then choose <strong>Add to Home Screen</strong>.",
  "install.steps.confirm": "Tap <strong>Add</strong> in the top right corner. The icon appears on the home screen.",
  "install.steps.note":
    "A home-screen app keeps chats and AI providers separate from Safari, so what you have in Safari does not carry over.",
  "install.steps.gotIt": "Got it",

  "password.show": "Show",

  "personalization.use": "Use personalization",
  "personalization.useHint": "Applies to the next messages in all conversations. Turn it off to keep the content without using it.",
  "personalization.nickname": "The assistant calls you",
  "personalization.nicknameHint": "A name or form of address, for example Rizal, Kak Ana, or Pak Budi.",
  "personalization.nicknamePlaceholder": "Nickname",
  "personalization.about": "About you",
  "personalization.aboutHint": "Your job, interests, or anything else that helps the assistant understand you.",
  "personalization.aboutPlaceholder": "Example: I am a backend developer in Jakarta, and I often use Go and PostgreSQL.",
  "personalization.instructions": "Custom instructions",
  "personalization.instructionsHint":
    "Language, tone, length, and format of answers. Rules about safety, tools, and citations still apply.",
  "personalization.instructionsPlaceholder": "Example: Answer briefly and to the point. Use a casual tone. Include code examples when relevant.",
  "personalization.saved": "Saved",
  "personalization.clear": "Clear",
  "personalization.title": "Personalization",
  "personalization.subtitle":
    "Tell the assistant what to call you and how you like answers. The content is added to the system instructions of every message.",
  "personalization.privacy":
    "Stored only in this browser and sent to the model provider with every message. Do not write passwords or secret data here.",

  "providers.defaultBadge": "Default",
  "providers.defaultCard":
    "Set on the server through <code>ARIA_ROUTER_*</code> and <code>ALLOWED_MODELS</code>. Cannot be changed here.",
  "providers.defaultTail": "Cannot be changed here.",
  "providers.title": "AI providers",
  "providers.subtitle": "Add other OpenAI-compatible APIs. Their models appear in the model picker, next to the built-in models.",
  "providers.add": "Add a provider",
  "providers.edit": "Edit {name}",
  "providers.delete": "Delete {name}",
  "providers.privacy":
    "The API key is stored only in this browser. The app's server forwards it to the provider while you chat, without storing it. Do not add a key on a shared computer.",

  "providerForm.new": "New provider",
  "providerForm.edit": "Edit {name}",
  "providerForm.quickPick": "Quick pick",
  "providerForm.name": "Name",
  "providerForm.baseURL": "Base URL",
  "providerForm.apiKey": "API key",
  "providerForm.showKey": "Show API key",
  "providerForm.models": "Models",
  "providerForm.helpAria": "How to add models",
  "providerForm.helpTitle": "How to add models",
  "providerForm.help.fetch":
    "Fetch the model list, then tick the ones you use, or Select all. The search narrows Select all to its results.",
  "providerForm.help.manual": "Or write model IDs. Separate several IDs with commas or line breaks.",
  "providerForm.help.paste": "You can also paste a list from the provider's documentation.",
  "providerForm.help.enter": "Enter or Add inserts them all. Shift+Enter makes a new line.",
  "providerForm.help.skip": "IDs that already exist are skipped.",
  "providerForm.help.flags":
    "The All models row turns Images, Thinking, and Tools on or off for all models at once.",
  "providerForm.fetch": "Fetch the model list",
  "providerForm.listEmpty": "The provider sent no model list. Write the model IDs below.",
  "providerForm.searchIn": "Search among {n} models",
  "providerForm.searchAria": "Search models",
  "providerForm.selectAll": "Select all",
  "providerForm.selectAllResults": "Select all search results",
  "providerForm.noMatch": "Nothing matches.",
  "providerForm.moreLeft": "{n} more models. Narrow the search.",
  "providerForm.manualPlaceholder": "Or write model IDs, e.g. gpt-5-mini, gpt-5",
  "providerForm.manualAria": "Model IDs",
  "providerForm.add": "Add",
  "providerForm.manualHint": "Several at once work too: separate them with commas or line breaks.",
  "providerForm.added": "{n} models added.",
  "providerForm.duplicates": "{n} already in the list.",
  "providerForm.allModels": "All models ({n})",
  "providerForm.flagForAll": "{flag} for all models",
  "providerForm.onCount": "On for {n} of {m} models",
  "providerForm.removeModel": "Remove model {id}",
  "providerForm.flagsNote": "Turn Images and Thinking on only when the model supports them. Turn Tools off for models that cannot call functions.",
  "providerForm.saveChanges": "Save changes",
  "providerForm.saveProvider": "Save provider",
  "providerForm.flag.vision": "Images",
  "providerForm.flag.thinking": "Thinking",
  "providerForm.flag.tools": "Tools",
  "providerForm.error.name": "Give this provider a name.",
  "providerForm.error.url": "Invalid base URL. Example: https://api.openai.com/v1",
  "providerForm.error.key": "Fill in the API key.",
  "providerForm.error.models": "Add at least one model.",
  "providerForm.error.connection": "The connection to the server was lost. Check the network, then try again.",

  "flag.vision": "Images",
  "flag.thinking": "Thinking",
  "flag.tools": "Tools",

  "image.error.notImage": "Only image files can be added.",
  "image.error.tooBig": "The image is at most 32 MB.",
  "image.error.unreadable": "This image cannot be read. Use JPEG, PNG, WebP, or GIF.",
  "image.error.noCanvas": "This browser cannot process images.",
  "attachments.error.max": "At most {n} images per message.",
  "attachments.error.total": "All images together are at most 10 MB.",
  "attachments.error.unreadable": "This image cannot be read.",

  "usage.tokens": "{total} tokens ({prompt} in, {completion} out)",
  "usage.cost": "{tokens}, cost {cost}",
  "usage.short": "{total} tokens",

  "error.network": "The connection to the server was lost. Check the network, then try again.",
  "error.networkStalled":
    "The connection to the server was lost mid-answer, for example because the screen locked or the network changed. Try again.",
  "error.bad_request": "The provider rejected this request as invalid. Try another model or start a new conversation.",
  "error.unauthorized": "The API key is wrong or has been revoked. Check the server settings.",
  "error.quota":
    "The credit is used up, the API key's credit limit is reached, or this model is outside your plan. Top up or pick another model, then try again.",
  "error.model_unavailable": "This model is not available. Pick another model, then try again.",
  "error.too_large": "The request is too large. Use fewer images or start a new conversation.",
  "error.rate_limit": "The request limit for the AI provider was reached. Wait a moment, then try again.",
  "error.config":
    "The server is not configured yet. Fill in ARIA_ROUTER_API_KEY, ARIA_ROUTER_BASE_URL, and AI_MODEL in .env.local, then restart the server.",
  "error.provider_down": "The AI provider cannot be reached right now. Try again in a moment.",
  "error.unknown": "The AI provider rejected this request. Try again or pick another model.",
  "error.unreadable": "This receipt cannot be read. Try a clearer, upright photo.",
  "error.unreadableTruncated":
    "The result is too long for this model. Pick another model, or photograph the receipt in parts.",
}

export type MessageKey = keyof typeof en

/** Indonesian. The type makes a missing or extra key a compile error. */
const id: Record<MessageKey, string> = {
  "app.name": "Fala Assistance",

  "lang.label": "Bahasa",

  "common.back": "Kembali ke obrolan",
  "common.cancel": "Batal",
  "common.save": "Simpan",
  "common.delete": "Hapus",
  "common.close": "Tutup",
  "common.retry": "Coba lagi",
  "common.running": "Berjalan…",
  "common.done": "Selesai",
  "common.failed": "Gagal",
  "common.unfinished": "Tidak selesai",

  "chat.empty.title": "Ada yang bisa dibantu?",
  "chat.empty.subtitle": "Saya bisa melihat gambar, membaca halaman web, berhitung, dan mengecek waktu.",
  "chat.suggestion.write.label": "Tulis",
  "chat.suggestion.write.prompt": "Bantu tulis pesan izin tidak masuk kerja karena sakit, singkat dan sopan",
  "chat.suggestion.explain.label": "Jelaskan",
  "chat.suggestion.explain.prompt": "Jelaskan cara kerja inflasi dengan contoh sehari-hari",
  "chat.suggestion.plan.label": "Rencanakan",
  "chat.suggestion.plan.prompt": "Buat menu makan sehat seminggu dengan anggaran Rp300 ribu",
  "chat.suggestion.calculate.label": "Hitung",
  "chat.suggestion.calculate.prompt": "Hitung cicilan KPR Rp500 juta, bunga 7% per tahun, tenor 15 tahun",
  "chat.sidebar.conversations": "Percakapan",
  "chat.sidebar.new": "Obrolan baru",
  "chat.sidebar.openList": "Buka daftar percakapan",
  "chat.sidebar.pickOrDelete": "Pilih atau hapus percakapan yang tersimpan",
  "chat.sidebar.install": "Pasang aplikasi",
  "chat.sidebar.personalization": "Personalisasi",
  "chat.sidebar.providers": "Penyedia AI",

  "settings.title": "Pengaturan",

  "toast.dismiss": "Tutup notifikasi",
  "conversations.deleted": "Percakapan terhapus",
  "providers.savedToast": "Penyedia tersimpan",
  "providers.deletedToast": "Penyedia dihapus",
  "chat.footer.total": "Total percakapan: {usage}",
  "chat.footer.totalShort": "Total {usage}",
  "chat.footer.disclaimer": "AI bisa keliru. Periksa info penting.",

  "composer.send": "Kirim",
  "composer.thinking.default.name": "Default",
  "composer.thinking.default.description": "Mengikuti bawaan model",
  "composer.thinking.default.for": "Bawaan model ini: {level}",
  "composer.thinking.off.name": "Off",
  "composer.thinking.off.description": "Langsung menjawab, paling cepat",
  "composer.thinking.low.name": "Low",
  "composer.thinking.low.description": "Berpikir singkat",
  "composer.thinking.high.name": "High",
  "composer.thinking.high.description": "Lebih teliti, lebih lambat",
  "composer.thinking.max.name": "Max",
  "composer.thinking.max.description": "Paling teliti dan paling mahal",
  "composer.thinking.aria": "Tingkat berpikir",
  "composer.group.builtIn": "Bawaan",
  "composer.price": "{prompt} masuk, {completion} keluar / 1 jt token",
  "composer.limit": "Pesan sudah mencapai batas {n} karakter. Teks selebihnya tidak dimasukkan.",
  "composer.visionProblem": "Model ini tidak bisa melihat gambar. Pilih model lain atau hapus gambarnya.",
  "composer.imageAlt": "Gambar {n}",
  "composer.removeImage": "Hapus gambar {n}",
  "composer.placeholder": "Tulis pesan",
  "composer.inputAria": "Pesan",
  "composer.addImage": "Tambah gambar",
  "composer.addImageTip": "Tambah gambar, atau tempel di kotak pesan",
  "composer.noVisionTip": "Model ini tidak bisa melihat gambar",
  "composer.scan": "Scan struk",
  "composer.scanTip": "Scan struk",

  "conversations.saveFailed": "Penyimpanan browser penuh, jadi perubahan terbaru tidak tersimpan. Hapus beberapa percakapan.",
  "conversations.empty": "Percakapan akan tersimpan di browser ini.",
  "conversations.search": "Cari percakapan",
  "conversations.clearSearch": "Hapus pencarian",
  "conversations.noMatch": "Tidak ada percakapan yang judulnya cocok.",
  "conversations.deleteOne": "Hapus percakapan: {title}",

  "status.writing": "Menulis",
  "status.web": "Mencari di web",
  "status.reading": "Membaca halaman",
  "status.calculate": "Menghitung",
  "status.time": "Mengecek waktu",
  "status.tool": "Menjalankan alat",
  "status.thinking1": "Berpikir",
  "status.thinking2": "Berpikir lebih dalam",
  "status.thinking3": "Menimbang pilihan",
  "status.thinking4": "Merangkai jawaban",

  "theme.light": "Terang",
  "theme.dark": "Gelap",
  "theme.system": "Otomatis",
  "theme.aria": "Tema",

  "attach.attach": "Lampirkan",
  "attach.addImage": "Tambah gambar",
  "attach.scan": "Scan struk",
  "attach.noVision": "Model ini tidak bisa melihat gambar.",

  "receipt.aria": "Hasil scan struk",
  "receipt.title": "Scan struk",
  "receipt.close": "Tutup hasil scan",
  "receipt.scanning": "Membaca struk",
  "receipt.merchant": "Toko",
  "receipt.date": "Tanggal",
  "receipt.total": "Total",
  "receipt.currency": "Mata uang",
  "receipt.category": "Kategori",
  "receipt.items": "Barang",
  "receipt.item": "Barang",
  "receipt.qty": "Jumlah",
  "receipt.unitPrice": "Harga satuan",
  "receipt.add": "Tambah barang",
  "receipt.removeItem": "Hapus barang: {name}",
  "receipt.notSaved": "Hasil ini tidak disimpan.",

  "image.unavailable": "Gambar tidak tersedia",
  "image.open": "Buka gambar",
  "image.alt": "Gambar yang dikirim",

  "delete.deleted": "Terhapus",
  "delete.kept": "Batal dihapus",
  "delete.confirm": "Ya, hapus",

  "reasoning.title": "Proses berpikir",

  "tool.arguments": "Argumen",
  "tool.result": "Hasil",

  "process.thinking": "berpikir",
  "process.searches": "{n} pencarian web",
  "process.pages": "{n} halaman",
  "process.others": "{n} alat lain",
  "process.failed": "{n} gagal",
  "process.steps": "{n} langkah",

  "messages.newest": "Ke pesan terbaru",
  "messages.note.none": "Model tidak memberikan jawaban.",
  "messages.note.length": "Jawaban terpotong karena mencapai batas panjang.",
  "messages.note.maxSteps": "Agent berhenti karena mencapai batas 5 langkah.",
  "messages.note.stopped": "Jawaban dihentikan.",

  "reply.regenerate": "Buat ulang jawaban",
  "reply.copy": "Salin",
  "reply.copied": "Tersalin",
  "reply.copyReady": "Siap disalin",
  "reply.copyText": "teks",
  "reply.stop": "Hentikan",
  "reply.sendDeep": "Kirim, tahan untuk berpikir lebih dalam",
  "reply.send": "Kirim",

  "websearch.query": "Mencari “{q}”",
  "websearch.searching": "Mencari di web",
  "websearch.read": "{n} situs dibaca",
  "websearch.more": "Tampilkan {n} sumber lagi",

  "pagereads.reading": "Membaca {host}",
  "pagereads.page": "halaman",
  "pagereads.readingMany": "Membaca {n} halaman",
  "pagereads.read": "{n} halaman dibaca",

  "citation.source": "Sumber {n}: {host}",

  "install.banner.aria": "Pasang aplikasi",
  "install.banner.title": "Pasang {name}",
  "install.banner.subtitle": "Buka dari layar utama, layar penuh seperti aplikasi.",
  "install.banner.how": "Caranya",
  "install.banner.install": "Instal",
  "install.steps.title": "Pasang di layar utama",
  "install.steps.subtitle": "{name} jadi punya ikon sendiri dan terbuka layar penuh, tanpa bilah browser.",
  "install.steps.step": "Langkah {n}: ",
  "install.steps.safari": "Buka halaman ini di <strong>Safari</strong> dulu. Browser di dalam aplikasi lain tidak bisa memasangnya.",
  "install.steps.share": "Ketuk <strong>Bagikan</strong> di bilah Safari. Jika tidak terlihat, ketuk tombol lainnya dulu.",
  "install.steps.add": "Gulir ke bawah, lalu pilih <strong>Tambahkan ke Layar Utama</strong>.",
  "install.steps.confirm": "Ketuk <strong>Tambah</strong> di pojok kanan atas. Ikonnya muncul di layar utama.",
  "install.steps.note":
    "Aplikasi di layar utama menyimpan obrolan dan penyedia AI secara terpisah dari Safari, jadi yang sudah ada di Safari tidak ikut pindah.",
  "install.steps.gotIt": "Mengerti",

  "password.show": "Tampilkan",

  "personalization.use": "Pakai personalisasi",
  "personalization.useHint": "Berlaku untuk pesan berikutnya di semua percakapan. Matikan untuk menyimpan isinya tanpa dipakai.",
  "personalization.nickname": "Asisten memanggil Anda",
  "personalization.nicknameHint": "Nama atau sapaan, misalnya Rizal, Kak Ana, atau Pak Budi.",
  "personalization.nicknamePlaceholder": "Nama panggilan",
  "personalization.about": "Tentang Anda",
  "personalization.aboutHint": "Pekerjaan, minat, atau hal lain yang membantu asisten memahami Anda.",
  "personalization.aboutPlaceholder": "Contoh: Saya pengembang backend di Jakarta, sering memakai Go dan PostgreSQL.",
  "personalization.instructions": "Instruksi khusus",
  "personalization.instructionsHint": "Bahasa, nada, panjang, dan format jawaban. Aturan keamanan, alat, dan sitasi tetap berlaku.",
  "personalization.instructionsPlaceholder": "Contoh: Jawab singkat dan langsung ke inti. Pakai bahasa santai. Sertakan contoh kode bila relevan.",
  "personalization.saved": "Tersimpan",
  "personalization.clear": "Kosongkan",
  "personalization.title": "Personalisasi",
  "personalization.subtitle":
    "Beri tahu asisten cara memanggil Anda dan cara menjawab yang Anda suka. Isinya ditambahkan ke instruksi sistem di setiap pesan.",
  "personalization.privacy":
    "Disimpan hanya di browser ini dan dikirim ke penyedia model bersama setiap pesan. Jangan menulis kata sandi atau data rahasia di sini.",

  "providers.defaultBadge": "Bawaan",
  "providers.defaultCard": "Diatur di server lewat <code>ARIA_ROUTER_*</code> dan <code>ALLOWED_MODELS</code>. Tidak bisa diubah dari sini.",
  "providers.defaultTail": "Tidak bisa diubah dari sini.",
  "providers.title": "Penyedia AI",
  "providers.subtitle": "Tambahkan API lain yang kompatibel dengan OpenAI. Modelnya muncul di pemilih model, di samping model bawaan.",
  "providers.add": "Tambah penyedia",
  "providers.edit": "Ubah {name}",
  "providers.delete": "Hapus {name}",
  "providers.privacy":
    "API key disimpan hanya di browser ini. Server aplikasi meneruskannya ke penyedia saat Anda mengobrol, tanpa menyimpannya. Jangan menambahkan key di komputer bersama.",

  "providerForm.new": "Penyedia baru",
  "providerForm.edit": "Ubah {name}",
  "providerForm.quickPick": "Pilih cepat",
  "providerForm.name": "Nama",
  "providerForm.baseURL": "Base URL",
  "providerForm.apiKey": "API key",
  "providerForm.showKey": "Tampilkan API key",
  "providerForm.models": "Model",
  "providerForm.helpAria": "Cara menambah model",
  "providerForm.helpTitle": "Cara menambah model",
  "providerForm.help.fetch": "Ambil daftar model, lalu centang yang dipakai, atau Pilih semua. Pencarian membatasi Pilih semua ke hasilnya.",
  "providerForm.help.manual": "Atau tulis ID model. Pisahkan beberapa ID dengan koma atau baris baru.",
  "providerForm.help.paste": "Bisa juga tempel daftar dari dokumentasi penyedia.",
  "providerForm.help.enter": "Enter atau Tambah memasukkan semuanya. Shift+Enter membuat baris baru.",
  "providerForm.help.skip": "ID yang sudah ada dilewati.",
  "providerForm.help.flags": "Baris Semua model menyalakan atau mematikan Gambar, Thinking, dan Alat untuk semua model sekaligus.",
  "providerForm.fetch": "Ambil daftar model",
  "providerForm.listEmpty": "Penyedia tidak mengirim daftar model. Tulis ID model di bawah.",
  "providerForm.searchIn": "Cari di {n} model",
  "providerForm.searchAria": "Cari model",
  "providerForm.selectAll": "Pilih semua",
  "providerForm.selectAllResults": "Pilih semua hasil pencarian",
  "providerForm.noMatch": "Tidak ada yang cocok.",
  "providerForm.moreLeft": "{n} model lagi. Persempit pencarian.",
  "providerForm.manualPlaceholder": "Atau tulis ID model, mis. gpt-5-mini, gpt-5",
  "providerForm.manualAria": "ID model",
  "providerForm.add": "Tambah",
  "providerForm.manualHint": "Bisa banyak sekaligus: pisahkan dengan koma atau baris baru.",
  "providerForm.added": "{n} model ditambahkan.",
  "providerForm.duplicates": "{n} sudah ada di daftar.",
  "providerForm.allModels": "Semua model ({n})",
  "providerForm.flagForAll": "{flag} untuk semua model",
  "providerForm.onCount": "Menyala di {n} dari {m} model",
  "providerForm.removeModel": "Hapus model {id}",
  "providerForm.flagsNote": "Nyalakan Gambar dan Thinking hanya bila modelnya mendukung. Matikan Alat untuk model yang tidak bisa memanggil fungsi.",
  "providerForm.saveChanges": "Simpan perubahan",
  "providerForm.saveProvider": "Simpan penyedia",
  "providerForm.flag.vision": "Gambar",
  "providerForm.flag.thinking": "Thinking",
  "providerForm.flag.tools": "Alat",
  "providerForm.error.name": "Beri nama penyedia ini.",
  "providerForm.error.url": "Base URL tidak valid. Contoh: https://api.openai.com/v1",
  "providerForm.error.key": "Isi API key.",
  "providerForm.error.models": "Tambahkan minimal satu model.",
  "providerForm.error.connection": "Koneksi ke server terputus. Periksa jaringan, lalu coba lagi.",

  "flag.vision": "Gambar",
  "flag.thinking": "Thinking",
  "flag.tools": "Alat",

  "image.error.notImage": "Hanya file gambar yang bisa ditambahkan.",
  "image.error.tooBig": "Ukuran gambar maksimal 32 MB.",
  "image.error.unreadable": "Gambar ini tidak bisa dibaca. Gunakan JPEG, PNG, WebP, atau GIF.",
  "image.error.noCanvas": "Browser ini tidak bisa memproses gambar.",
  "attachments.error.max": "Maksimal {n} gambar per pesan.",
  "attachments.error.total": "Ukuran semua gambar maksimal 10 MB.",
  "attachments.error.unreadable": "Gambar ini tidak bisa dibaca.",

  "usage.tokens": "{total} token ({prompt} masuk, {completion} keluar)",
  "usage.cost": "{tokens}, biaya {cost}",
  "usage.short": "{total} token",

  "error.network": "Koneksi ke server terputus. Periksa jaringan, lalu coba lagi.",
  "error.networkStalled":
    "Koneksi ke server terputus di tengah jawaban, misalnya karena layar terkunci atau jaringan berganti. Coba lagi.",
  "error.bad_request": "Router menolak permintaan ini karena tidak valid. Coba model lain atau mulai percakapan baru.",
  "error.unauthorized": "API key salah atau sudah dicabut. Periksa pengaturan di server.",
  "error.quota":
    "Kredit habis, batas kredit API key tercapai, atau model ini di luar paket Anda. Isi ulang atau pilih model lain, lalu coba lagi.",
  "error.model_unavailable": "Model ini tidak tersedia. Pilih model lain, lalu coba lagi.",
  "error.too_large": "Permintaan terlalu besar. Kurangi gambar atau mulai percakapan baru.",
  "error.rate_limit": "Batas permintaan ke penyedia AI tercapai. Tunggu sebentar, lalu coba lagi.",
  "error.config":
    "Server belum dikonfigurasi. Isi ARIA_ROUTER_API_KEY, ARIA_ROUTER_BASE_URL, dan AI_MODEL di .env.local, lalu jalankan ulang server.",
  "error.provider_down": "Penyedia AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.",
  "error.unknown": "Penyedia AI menolak permintaan ini. Coba lagi atau pilih model lain.",
  "error.unreadable": "Struk ini tidak bisa dibaca. Coba foto yang lebih jelas dan tegak.",
  "error.unreadableTruncated": "Hasilnya terlalu panjang untuk model ini. Pilih model lain, atau foto struknya per bagian.",
}

const STRINGS: Record<Language, Record<MessageKey, string>> = { en, id }

/** Translation for an explicit language, for display code that holds the language in hand. */
export function translate(lang: Language, key: MessageKey, vars?: Record<string, string | number>): string {
  let text = STRINGS[lang][key]
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
  return text
}

/** The four rotating "thinking" labels, advanced on a timer in the UI. */
export function thinkingLabels(lang: Language): string[] {
  return (["status.thinking1", "status.thinking2", "status.thinking3", "status.thinking4"] as const).map((key) =>
    translate(lang, key)
  )
}

/** Client-side text for a server error, by code, falling back to the server's own message. */
export function errorMessage(error: { code: string; message: string }, lang: Language): string {
  const known: Partial<Record<string, MessageKey>> = {
    network: "error.network",
    network_stalled: "error.networkStalled",
    bad_request: "error.bad_request",
    unauthorized: "error.unauthorized",
    quota: "error.quota",
    model_unavailable: "error.model_unavailable",
    too_large: "error.too_large",
    rate_limit: "error.rate_limit",
    config: "error.config",
    provider_down: "error.provider_down",
    unknown: "error.unknown",
    unreadable: "error.unreadable",
    unreadableTruncated: "error.unreadableTruncated",
  }
  const key = known[error.code]
  return key ? translate(lang, key) : error.message
}

/** Localized number formatting: Indonesian spacing versus English grouping. */
export function numberLocale(lang: Language): string {
  return lang === "id" ? "id-ID" : "en-US"
}
