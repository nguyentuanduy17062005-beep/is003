import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Projector } from 'lucide-react';
import { useAuth } from '../../auth';
import { api, fmtDT, toISO, toLocalInput } from '../../api';
import { useLoad, useToast, Spinner, Empty, Modal, Field, Badge, useConfirm } from '../../components/ui';

const blank = (maCLB) => { const s = new Date(Date.now() + 86400000); s.setMinutes(0, 0, 0); const e = new Date(s.getTime() + 2 * 3600000);
  return { maCLB, tenSK: '', diaDiem: '', thoiGianBatDau: toLocalInput(s), thoiGianKetThuc: toLocalInput(e), soLuongToiDa: 50, diemHoatDong: 5, trangThai: 'Hoạt động' }; };

export default function EventsPage() {
  const { user } = useAuth(); const toast = useToast(); const confirm = useConfirm(); const nav = useNavigate();
  const { data, reload } = useLoad(() => api.get('/club/events'));
  const [ed, setEd] = useState(null);
  const { data: clubs } = useLoad(() => api.get('/club/clubs'));
  const set = (k, v) => setEd((s) => ({ ...s, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    // validate phía UI (Backend validate lại)
    if (!(new Date(ed.thoiGianBatDau) < new Date(ed.thoiGianKetThuc))) return toast.err('Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc');
    if (Number(ed.soLuongToiDa) <= 0) return toast.err('Số lượng tối đa phải > 0');
    if (Number(ed.diemHoatDong) < 0) return toast.err('Điểm hoạt động phải >= 0');
    const body = { ...ed, thoiGianBatDau: toISO(ed.thoiGianBatDau), thoiGianKetThuc: toISO(ed.thoiGianKetThuc), soLuongToiDa: Number(ed.soLuongToiDa), diemHoatDong: Number(ed.diemHoatDong) };
    try { const r = ed.maSK ? await api.put(`/club/events/${ed.maSK}`, body) : await api.post('/club/events', body); toast.ok(ed.maSK ? r.message : 'Đã tạo. Sự kiện đang chờ Đoàn – Hội duyệt'); setEd(null); reload(); }
    catch (ex) { toast.err(ex.message); }
  };
  const del = async (ev) => { const direct = ev.trangThaiDuyet !== 'Đã duyệt' && ev.soDangKy === 0; if (!(await confirm({ title: direct ? 'Xóa sự kiện?' : 'Gửi đề nghị hủy/xóa?', message: direct ? `Xóa sự kiện "${ev.tenSK}"?` : `Gửi đề nghị hủy/xóa "${ev.tenSK}" lên Đoàn – Hội xét duyệt?`, confirmText: direct ? 'Xóa' : 'Gửi đề nghị' }))) return; try { const r = await api.del(`/club/events/${ev.maSK}`); toast.ok(r.message); reload(); } catch (e) { toast.err(e.message); } };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">Quản lý sự kiện</h1>
        <button className="btn-primary" onClick={() => setEd(blank(user.maCLB))}><Plus size={16} />Tạo sự kiện</button></div>
      {!data ? <Spinner /> : !data.length ? <Empty>Chưa có sự kiện.</Empty> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.map((ev) => {
            const ended = new Date(ev.thoiGianKetThuc) < new Date(), live = new Date(ev.thoiGianBatDau) <= new Date() && !ended;
            return (
              <div key={ev.maSK} className="card lift space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div><div className="text-xs font-semibold text-brand-600">{ev.tenCLB}</div><h3 className="font-bold leading-snug">{ev.tenSK}</h3><div className="text-sm text-slate-500">{fmtDT(ev.thoiGianBatDau)} → {fmtDT(ev.thoiGianKetThuc)}</div><div className="text-sm text-slate-500">{ev.diaDiem}</div></div>
                  <div className="flex flex-col items-end gap-1">{ev.trangThai === 'Đã hủy' ? <Badge color="red">Đã hủy</Badge> : ended ? <Badge>Kết thúc</Badge> : live ? <Badge color="green" pulse>Đang diễn ra</Badge> : <Badge color="blue">Sắp diễn ra</Badge>}
                  {ev.trangThaiDuyet === 'Chờ duyệt' && <Badge color="amber">Chờ duyệt</Badge>}{ev.trangThaiDuyet === 'Từ chối' && <Badge color="red">Bị từ chối</Badge>}{ev.yeuCauHuy && <Badge color="amber">Chờ duyệt hủy/xóa</Badge>}</div>
                </div>
                <div className="flex gap-4 text-sm"><span>Đăng ký <b>{ev.soDangKy}</b>/{ev.soLuongToiDa}</span><span>Check-in <b>{ev.soCheckIn}</b></span><span>+{ev.diemHoatDong}đ</span>
                  {ev.phienCheckIn && <Badge color="green" pulse>Phiên check-in mở</Badge>}</div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary" disabled={ev.trangThai === 'Đã hủy' || ev.trangThaiDuyet !== 'Đã duyệt'} title={ev.trangThaiDuyet !== 'Đã duyệt' ? 'Cần Đoàn – Hội duyệt trước' : ''} onClick={() => nav(`/club/events/${ev.maSK}/live`)}><Projector size={16} />Trình chiếu QR</button>
                  <button className="btn-ghost" onClick={() => setEd({ ...ev, thoiGianBatDau: toLocalInput(ev.thoiGianBatDau), thoiGianKetThuc: toLocalInput(ev.thoiGianKetThuc) })}><Pencil size={15} />Sửa</button>
                  <button className="btn-ghost !text-rose-600" onClick={() => del(ev)}><Trash2 size={15} />{ev.trangThaiDuyet !== 'Đã duyệt' && ev.soDangKy === 0 ? 'Xóa' : 'Đề nghị hủy/xóa'}</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {ed && (
        <Modal title={ed.maSK ? 'Sửa sự kiện' : 'Tạo sự kiện'} onClose={() => setEd(null)} wide>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="CLB tổ chức"><select className="input" required value={ed.maCLB} onChange={(e) => set('maCLB', e.target.value)}>{(clubs || []).map((c) => <option key={c.maCLB} value={c.maCLB}>{c.tenCLB}</option>)}</select></Field></div>
            <div className="sm:col-span-2"><Field label="Tên sự kiện"><input className="input" required value={ed.tenSK} onChange={(e) => set('tenSK', e.target.value)} /></Field></div>
            <div className="sm:col-span-2"><Field label="Địa điểm"><input className="input" required value={ed.diaDiem} onChange={(e) => set('diaDiem', e.target.value)} /></Field></div>
            <Field label="Bắt đầu"><input type="datetime-local" className="input" required value={ed.thoiGianBatDau} onChange={(e) => set('thoiGianBatDau', e.target.value)} /></Field>
            <Field label="Kết thúc"><input type="datetime-local" className="input" required value={ed.thoiGianKetThuc} onChange={(e) => set('thoiGianKetThuc', e.target.value)} /></Field>
            <Field label="Số lượng tối đa (>0)"><input type="number" min="1" className="input" required value={ed.soLuongToiDa} onChange={(e) => set('soLuongToiDa', e.target.value)} /></Field>
            <Field label="Điểm hoạt động (≥0)"><input type="number" min="0" className="input" required value={ed.diemHoatDong} onChange={(e) => set('diemHoatDong', e.target.value)} /></Field>
            {ed.maSK && <div className="sm:col-span-2"><Field label="Trạng thái"><select className="input" value={ed.trangThai} onChange={(e) => set('trangThai', e.target.value)}><option value="Hoạt động">Hoạt động</option><option value="Đã hủy">Đề nghị hủy (chờ duyệt)</option></select></Field></div>}
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={() => setEd(null)}>Hủy</button><button className="btn-primary">{ed.maSK ? 'Lưu & gửi duyệt' : 'Tạo & gửi duyệt'}</button></div>
            <p className="text-xs text-slate-500 sm:col-span-2">Sự kiện mới hoặc đã chỉnh sửa cần Đoàn – Hội duyệt trước khi sinh viên thấy và check-in.</p>
          </form>
        </Modal>
      )}
    </div>
  );
}
