import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Projector, Archive } from 'lucide-react';
import { useAuth } from '../../auth';
import { api, toISO } from '../../api';
import { useLoad, useToast, Spinner, Empty, useConfirm } from '../../components/ui';
import { EventCard, EventForm, TabBar, matchTab, blankEvent, editEvent } from '../../components/EventCard';

export default function EventsPage() {
  const { user } = useAuth(); const toast = useToast(); const confirm = useConfirm(); const nav = useNavigate();
  const { data, reload } = useLoad(() => api.get('/club/events'));
  const { data: clubs } = useLoad(() => api.get('/club/clubs'));
  const [ed, setEd] = useState(null);
  const [tab, setTab] = useState('all');

  const save = async (e) => {
    e.preventDefault();
    if (!(new Date(ed.thoiGianBatDau) < new Date(ed.thoiGianKetThuc))) return toast.err('Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc');
    if (Number(ed.soLuongToiDa) <= 0) return toast.err('Số lượng tối đa phải > 0');
    if (Number(ed.diemHoatDong) < 0) return toast.err('Điểm hoạt động phải >= 0');
    const body = { ...ed, thoiGianBatDau: toISO(ed.thoiGianBatDau), thoiGianKetThuc: toISO(ed.thoiGianKetThuc), soLuongToiDa: Number(ed.soLuongToiDa), diemHoatDong: Number(ed.diemHoatDong) };
    try { const r = ed.maSK ? await api.put(`/club/events/${ed.maSK}`, body) : await api.post('/club/events', body); toast.ok(ed.maSK ? r.message : 'Đã tạo. Sự kiện đang chờ Đoàn – Hội duyệt'); setEd(null); reload(); }
    catch (ex) { toast.err(ex.message); }
  };
  const del = async (ev) => {
    const direct = ev.trangThaiDuyet !== 'Đã duyệt' && ev.soDangKy === 0;
    if (!(await confirm({ title: direct ? 'Xóa sự kiện?' : 'Gửi đề nghị hủy/xóa?', message: direct ? `Xóa sự kiện "${ev.tenSK}"?` : `Gửi đề nghị hủy/xóa "${ev.tenSK}" lên Đoàn – Hội xét duyệt?`, confirmText: direct ? 'Xóa' : 'Gửi đề nghị' }))) return;
    try { const r = await api.del(`/club/events/${ev.maSK}`); toast.ok(r.message); reload(); } catch (e) { toast.err(e.message); }
  };

  const list = (data || []).filter((ev) => matchTab(ev, tab));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Quản lý sự kiện</h1><p className="mt-0.5 text-sm text-slate-500">Tạo, chỉnh sửa và trình chiếu mã check-in cho sự kiện của CLB.</p></div>
        <button className="btn-primary" onClick={() => setEd(blankEvent(user.maCLB))}><Plus size={16} />Tạo sự kiện</button>
      </div>
      <TabBar tab={tab} setTab={setTab} data={data} />
      {tab === 'trash' && <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"><Archive size={16} />Các sự kiện đã hủy được lưu riêng tại đây. Muốn khôi phục hoặc xóa vĩnh viễn, hãy liên hệ Đoàn – Hội.</div>}
      {!data ? <Spinner /> : !list.length ? <div className="card"><Empty>{tab === 'trash' ? 'Thùng rác trống — chưa có sự kiện nào bị hủy.' : 'Không có sự kiện nào trong mục này.'}</Empty></div> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((ev) => (
            <EventCard key={ev.maSK} ev={ev} actions={ev.trangThai === 'Đã hủy' ? null : (<>
              <button className="btn-primary flex-1" disabled={ev.trangThaiDuyet !== 'Đã duyệt'} title={ev.trangThaiDuyet !== 'Đã duyệt' ? 'Cần Đoàn – Hội duyệt trước' : ''} onClick={() => nav(`/club/events/${ev.maSK}/live`)}><Projector size={16} />Trình chiếu QR</button>
              <button className="btn-ghost !h-10 !w-10 !p-0" title="Sửa sự kiện" onClick={() => setEd(editEvent(ev))}><Pencil size={16} /></button>
              <button className="btn-ghost !h-10 !w-10 !p-0 !text-rose-600" title={ev.trangThaiDuyet !== 'Đã duyệt' && ev.soDangKy === 0 ? 'Xóa sự kiện' : 'Đề nghị hủy/xóa'} onClick={() => del(ev)}><Trash2 size={16} /></button>
            </>)} />
          ))}
        </div>
      )}
      {ed && <EventForm ed={ed} setEd={setEd} clubs={clubs} onSave={save} onClose={() => setEd(null)} />}
    </div>
  );
}
