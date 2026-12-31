// Latihan pemula. [judul, penjelasan] = materi, [soal, pilihan, indeks benar, alasan] = kuis
(() => {
const L = {
chess: [
 ['Tujuan', 'Skakmat: raja lawan diserang dan tidak bisa lolos. Awal main: kuasai tengah, keluarkan kuda dan gajah, lalu rokade.'],
 ['Nilai bidak', 'Pion 1, kuda 3, gajah 3, benteng 5, menteri 9. Sebelum memukul, hitung apa yang kamu dapat dan apa yang hilang.'],
 ['Kudamu bisa memukul benteng, lalu kuda itu dipukul balik. Untung?', ['Ya, +2', 'Impas', 'Rugi'], 0, 'Dapat 5, hilang 3.'],
 ['Bidak mana yang bisa melompati bidak lain?', ['Gajah', 'Kuda', 'Menteri'], 1, 'Kuda bergerak bentuk L dan boleh melompat.'],
 ['Sebelum melangkah', 'Cek tiga hal: skak, pukulan, dan ancaman lawan. Coba sekarang di level Easy.']],
shogi: [
 ['Tujuan', 'Skakmat raja lawan. Bidak yang kamu tangkap jadi milikmu dan bisa diturunkan (drop) lagi ke petak kosong.'],
 ['Gerakan', '歩 maju 1. 香 maju lurus. 桂 lompat L ke depan. 銀 diagonal + maju. 金 6 arah. 角 diagonal. 飛 lurus. 王 1 petak ke segala arah.'],
 ['Promosi', 'Bidak bisa promosi saat masuk, keluar, atau bergerak di 3 baris terjauh.'],
 ['Boleh drop pion di lajur yang sudah ada pion biasamu?', ['Boleh', 'Tidak'], 1, 'Itu nifu, langkah terlarang.'],
 ['Boleh skakmat dengan drop pion?', ['Boleh', 'Tidak'], 1, 'Itu uchifuzume. Skak dengan drop pion boleh, skakmat tidak.'],
 ['Tips', 'Jaga raja dengan 金 dan 銀, dan jangan asal tukar bidak: lawan juga bisa menurunkannya.']],
poker: [
 ['Tujuan', 'Susun 5 kartu terbaik dari 2 kartumu + 5 kartu meja, atau buat semua lawan fold.'],
 ['Urutan tangan (lemah ke kuat)', 'High card, pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush.'],
 ['Mana yang menang?', ['Straight', 'Flush'], 1, 'Flush lebih jarang.'],
 ['Pot odds', 'Equity minimal untuk call = biaya call ÷ (pot sekarang + biaya call).'],
 ['Pot 150 (sudah termasuk bet lawan 50). Kamu call 50. Butuh equity?', ['25%', '33%', '50%'], 0, '50 ÷ (150 + 50) = 25%.'],
 ['Setelah flop kamu punya 4 kartu satu jenis. Peluang flush sampai river?', ['±15%', '±35%', '±60%'], 1, '9 outs × 4 ≈ 36%.'],
 ['Tips', 'Pemula: fold kartu jelek sebelum flop, lalu bandingkan panel equity dengan pot odds.']],
figgie: [
 ['Deck', '40 kartu: satu suit 12 kartu, dua suit 10, satu suit 8. Kamu tidak tahu yang mana.'],
 ['Goal suit', 'Goal suit = warna sama dengan suit 12 kartu. ♠ pasangan ♣, ♥ pasangan ♦.'],
 ['Suit 12 kartu adalah ♥. Goal suit-nya?', ['♥', '♦', '♠'], 1, 'Sama-sama merah, tapi bukan ♥ sendiri.'],
 ['Tanganmu 5 ♠, 2 ♣, 2 ♥, 1 ♦. Tebakan goal terbaik?', ['♠', '♣', '♦'], 1, '♠ mungkin suit 12 kartu, jadi ♣ paling mungkin goal.'],
 ['Trading', 'Bid = harga beli tawaranmu, Ask = harga jualmu. Buy/Sell langsung menerima harga lawan. Beli goal murah, jual suit lain.'],
 ['Skor', 'Tiap kartu goal 10 chip. Pemegang terbanyak ambil sisa pot (100 atau 120). Buka Train sebelum mulai ronde karena timer tidak berhenti.']]
};
const lesson = L[document.currentScript.dataset.game];
const open = document.createElement('button');
open.className = 'btn'; open.textContent = '🎓 Train';
open.style.cssText = 'position:fixed;right:16px;bottom:16px;background:var(--felt);z-index:40';
const box = document.createElement('dialog');
box.className = 'panel';
box.style.cssText = 'color:var(--chalk);width:min(440px,92vw);padding:22px;line-height:1.6';
let i = 0, score = 0;
const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
function show() {
  box.replaceChildren();
  const step = lesson[i], quiz = step && step.length === 4;
  const next = el('button', step ? 'Lanjut' : 'Ulangi', 'btn');
  next.onclick = () => { if (step) i++; else i = score = 0; show(); };
  if (!step) box.append(el('h3', 'Latihan selesai'), el('p', `Benar ${score} dari ${lesson.filter((s) => s.length === 4).length} soal.`));
  else {
    box.append(el('small', `Langkah ${i + 1}/${lesson.length}`), el('h3', step[0]));
    if (!quiz) box.append(el('p', step[1]));
    else {
      next.hidden = true;
      const why = el('p', '');
      const picks = step[1].map((t, n) => {
        const b = el('button', t, 'btn secondary');
        b.style.margin = '0 6px 6px 0';
        b.onclick = () => {
          const ok = n === step[2]; if (ok) score++;
          why.textContent = (ok ? 'Benar. ' : `Belum tepat, jawabannya ${step[1][step[2]]}. `) + step[3];
          picks.forEach((x) => (x.disabled = true)); next.hidden = false;
        };
        return b;
      });
      box.append(...picks, why);
    }
  }
  const close = el('button', 'Tutup', 'btn secondary');
  close.onclick = () => box.close();
  box.append(next, ' ', close);
}
open.onclick = () => { show(); box.showModal(); };
document.body.append(open, box);
})();
