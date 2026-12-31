export function InstallGuide({ onSkip }: { onSkip: () => void }) {
  return (
    <main className="page notice">
      <h1>Thêm vào màn hình chính trước khi học</h1>
      <p>Tiến độ học trong tab Safari có thể không đi theo sang ứng dụng đã cài. Hãy cài trước, rồi học trong ứng dụng đó.</p>
      <ol className="steps">
        <li>Bấm nút Chia sẻ của Safari.</li>
        <li>Chọn <b>Thêm vào MH chính</b>.</li>
        <li>Mở <b>LaiChac</b> từ màn hình chính.</li>
      </ol>
      <button className="quiet" onClick={onSkip}>Vẫn học trong trình duyệt</button>
    </main>
  );
}

export function SafetyNote({ onDone }: { onDone: () => void }) {
  return (
    <main className="page notice">
      <h1>Không dùng ứng dụng khi đang lái xe</h1>
      <p>Chỉ học khi xe đã đỗ ở nơi an toàn hoặc khi bạn không cầm lái.</p>
      <button className="primary" onClick={onDone}>Đã hiểu</button>
    </main>
  );
}
