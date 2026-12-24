import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, RotateCcw, Archive } from 'lucide-react';
import { api, toISO } from '../../api';
import { useLoad, useToast, Spinner, Empty, useConfirm } from '../../components/ui';
import { EventCard, EventForm, TabBar, matchTab, evStatus, blankEvent, editEvent } from '../../components/EventCard';

export default function EventsPage() {
  const toast = useToast(); const confirm = useConfirm();
  const { data, reload } = useLoad(() => api.get('/union/events'));
  const { data: clubs } = useLoad(() => api.get('/union/clubs'));
  const [ed, setEd] = useState(null);
  const [tab, setTab] = useState('all');
  const pendingCount = (data || []).filter((e) => matchTab(e, 'pending')).length;

  const review = async (ev, action, ask) => {
    if (ask && !(await confirm({ ...ask }))) return;
    try { await api.post(`/union/events/${ev.maSK}/review`, { action }); toast.ok('Đã xử lý'); reload(); } catch (e) { toast.err(e.message); }
  };
  const save = async (e) => {
    e.preventDefault();
    if (!(new Date(ed.thoiGianBatDau) < new Date(ed.thoiGianKetThuc))) return toast.err('Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc');
    const body = { ...ed, thoiGianBatDau: toISO(ed.thoiGianBatDau), thoiGianKetThuc: toISO(ed.thoiGianKetThuc), soLuongToiDa: Number(ed.soLuongToiDa), diemHoatDong: Number(ed.diemHoatDong) };
    try { ed.maSK ? await api.put(`/union/events/${ed.maSK}`, body) : await api.post('/union/events', body); toast.ok('Đã lưu sự kiện'); setEd(null); reload(); }
    catch (ex) { toast.err(ex.message); }
  };
  const hardDelete = async (ev) => {
    if (!(await confirm({ title: 'Xóa vĩnh viễn?', message: `Xóa vĩnh viễn "${ev.tenSK}" cùng toàn bộ đăng ký, check-in và điểm rèn luyện liên quan? Không thể hoàn tác.`, confirmText: 'Xóa vĩnh viễn' }))) return;
    try { await api.del(`/union/events/${ev.maSK}`); toast.ok('Đã xóa vĩnh viễn'); reload(); } catch (e) { toast.err(e.message); }
  };

  const list = (data || []).filter((ev) => matchTab(ev, tab));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Sự kiện toàn trường</h1>
          <p className="mt-0.5 text-sm text-slate-500">{pendingCount ? <span className="font-semibold text-amber-600">{pendingCount} sự kiện đang chờ bạn xử lý</span> : 'Xét duyệt và quản lý sự kiện của các CLB.'}</p></div>
        <button className="btn-primary" onClick={() => setEd(blankEvent(clubs?.[0]?.maCLB))}><Plus size={16} />Tạo sự kiện</button>
      </div>
      <TabBar tab={tab} setTab={setTab} data={data} />
      {tab === 'trash' && <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"><Archive size={16} />Sự kiện đã hủy được giữ lại. Bạn có thể khôi phục hoặc xóa vĩnh viễn.</div>}
      {!data ? <Spinner /> : !list.length ? <div className="card"><Empty>{tab === 'trash' ? 'Thùng rác trống — chưa có sự kiện nào bị hủy.' : 'Không có sự kiện nào trong mục này.'}</Empty></div> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {list.map((ev) => {
            const cancelled = evStatus(ev) === 'cancel';
            return (
              <EventCard key={ev.maSK} ev={ev} actions={cancelled ? (<>
                <button className="btn-primary flex-1" onClick={() => review(ev, 'restore')}><RotateCcw size={16} />Khôi phục</button>
                <button className="btn-ghost !h-10 !w-10 !p-0 !text-rose-600" title="Xóa vĩnh viễn" onClick={() => hardDelete(ev)}><Trash2 size={16} /></button>
              </>) : (<>
                {ev.yeuCauHuy ? (<>
                  <button className="btn-danger flex-1" onClick={() => review(ev, 'approve-cancel', { title: 'Đồng ý hủy sự kiện?', message: `Đồng ý hủy "${ev.tenSK}"? Nếu đã có đăng ký, sự kiện sẽ chuyển vào mục Đã hủy; nếu chưa có thì bị xóa hẳn.`, confirmText: 'Đồng ý hủy' })}><Check size={16} />Duyệt hủy</button>
                  <button className="btn-ghost flex-1" onClick={() => review(ev, 'reject-cancel')}><X size={16} />Từ chối hủy</button>
                </>) : ev.trangThaiDuyet === 'Chờ duyệt' ? (<>
                  <button className="btn-success flex-1" onClick={() => review(ev, 'approve')}><Check size={16} />Duyệt</button>
                  <button className="btn-ghost flex-1" onClick={() => review(ev, 'reject')}><X size={16} />Từ chối</button>
                </>) : <div className="flex-1" />}
                <button className="btn-ghost !h-10 !w-10 !p-0" title="Sửa" onClick={() => setEd(editEvent(ev))}><Pencil size={16} /></button>
                <button className="btn-ghost !h-10 !w-10 !p-0 !text-rose-600" title="Hủy sự kiện (chuyển vào mục Đã hủy)" onClick={async () => { if (await confirm({ title: 'Hủy sự kiện?', message: `Chuyển "${ev.tenSK}" vào mục Đã hủy? Sinh viên sẽ không còn thấy sự kiện này.`, confirmText: 'Hủy sự kiện' })) { try { await api.post(`/union/events/${ev.maSK}/review`, { action: 'cancel' }); toast.ok('Đã chuyển vào mục Đã hủy'); reload(); } catch (e) { toast.err(e.message); } } }}><Trash2 size={16} /></button>
              </>)} />
            );
          })}
        </div>
      )}
      {ed && <EventForm union ed={ed} setEd={setEd} clubs={clubs} onSave={save} onClose={() => setEd(null)} />}
    </div>
  );
}
