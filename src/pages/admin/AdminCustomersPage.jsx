import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCodeMerge,
  faFileExcel,
  faMagnifyingGlass,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/formatters';

export default function AdminCustomersPage() {
  const { customers, orders, updateCustomer, mergeCustomers, deleteCustomer } = useStore();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [mergePrimary, setMergePrimary] = useState('');
  const [mergeDup, setMergeDup] = useState('');

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .map((c) => {
        const custOrders = orders.filter((o) => o.customerId === c.id || o.customerPhone === c.phone);
        const totalSpent = custOrders.reduce((s, o) => s + Number(o.total || 0), 0);
        return { ...c, orderCount: custOrders.length, totalSpent, orders: custOrders };
      })
      .filter((c) => {
        if (!q) return true;
        return c.name.toLowerCase().includes(q) || c.phone.includes(q);
      });
  }, [customers, orders, search]);

  const handleExportExcel = () => {
    const rows = enriched.map((c) => ({
      'الاسم': c.name,
      'رقم الموبايل': c.phone,
      'عدد الطلبات': c.orderCount,
      'إجمالي المشتريات (EGP)': c.totalSpent,
      'العنوان': c.address || '',
      'ملاحظات داخلية': c.notes || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    XLSX.writeFile(wb, 'Bambino-Customers.xlsx');
    showToast('تم تصدير بيانات العملاء إلى Excel بنجاح', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-extrabold text-2xl">إدارة العملاء</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            ملفات العملاء وسجل طلباتهم سرية للإدارة فقط ولا تظهر للزوار.
          </p>
        </div>
        <button type="button" onClick={handleExportExcel} className="btn-primary py-2.5 px-5 text-xs sm:text-sm">
          <FontAwesomeIcon icon={faFileExcel} />
          <span>تصدير Excel</span>
        </button>
      </div>

      {/* Duplicate Profile Merge Simulation */}
      {customers.length >= 2 && (
        <div className="boutique-card p-5 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="boutique-label text-xs">الملف الأساسي (الإبقاء عليه)</label>
            <select value={mergePrimary} onChange={(e) => setMergePrimary(e.target.value)} className="boutique-input py-2 text-xs">
              <option value="">اختاري عميلاً...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="boutique-label text-xs">الملف المكرر (دمجه وحذفه)</label>
            <select value={mergeDup} onChange={(e) => setMergeDup(e.target.value)} className="boutique-input py-2 text-xs">
              <option value="">اختاري عميلاً مكرراً...</option>
              {customers.filter((c) => c.id !== mergePrimary).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
            </select>
          </div>
          <button
            type="button"
            disabled={!mergePrimary || !mergeDup || mergePrimary === mergeDup}
            onClick={() => {
              mergeCustomers(mergePrimary, mergeDup);
              setMergePrimary('');
              setMergeDup('');
            }}
            className="btn-secondary py-2.5 px-4 text-xs"
          >
            <FontAwesomeIcon icon={faCodeMerge} />
            <span>دمج الملفين</span>
          </button>
        </div>
      )}

      <div className="boutique-card overflow-hidden">
        <div className="p-4 border-b border-[#efe3e6] dark:border-[#3d2e36]">
          <div className="relative max-w-sm">
            <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-sm" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم أو رقم الموبايل..."
              className="boutique-input pr-10 py-2"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-surface-warm dark:bg-surface-darkElevated text-xs font-semibold text-ink-muted">
              <tr>
                <th className="p-4">العميل</th>
                <th className="p-4">الطلبات</th>
                <th className="p-4">إجمالي المشتريات</th>
                <th className="p-4">ملاحظات داخلية</th>
                <th className="p-4 text-center">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
              {enriched.map((c) => (
                <tr key={c.id} className="hover:bg-brand-blush/20 dark:hover:bg-surface-darkElevated/40">
                  <td className="p-4">
                    <p className="font-heading font-bold text-ink dark:text-ink-dark">{c.name}</p>
                    <p className="text-xs text-ink-muted tabular-nums" dir="ltr">{c.phone}</p>
                    {c.address && <p className="text-[11px] text-ink-muted mt-0.5">{c.address}</p>}
                  </td>
                  <td className="p-4 font-bold tabular-nums">{c.orderCount}</td>
                  <td className="p-4 font-bold tabular-nums text-brand-deep dark:text-brand-rose">
                    {formatPrice(c.totalSpent)}
                  </td>
                  <td className="p-4">
                    <input
                      defaultValue={c.notes || ''}
                      onBlur={(e) => {
                        if (e.target.value !== (c.notes || '')) {
                          updateCustomer(c.id, { notes: e.target.value });
                        }
                      }}
                      placeholder="أضيفي ملاحظة..."
                      className="boutique-input py-1.5 text-xs max-w-xs"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <button
                      type="button"
                      onClick={() => deleteCustomer(c.id)}
                      className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors"
                      aria-label="حذف العميل"
                    >
                      <FontAwesomeIcon icon={faTrash} className="text-xs" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
