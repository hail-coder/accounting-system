// --- Data Structure & Persistence ---
const DB_NAME = 'ProfessionalAccountingDB_V3';
let db = JSON.parse(localStorage.getItem(DB_NAME)) || {
    users: [{ id: 1, username: 'admin', pass: '123', fullname: 'هائل أحمد', role: 'admin' }],
    customers: [],
    products: [
        { id: 1, name: 'لفة بيب كهرباء 50 متر', price: 55, currency: 'SAR', qty: 40, cat: 'بلاستيكية' },
        { id: 2, name: 'لفة بيب كهرباء 40 متر', price: 44, currency: 'SAR', qty: 10, cat: 'بلاستيكية' },
        { id: 3, name: 'لفة بيب كهرباء 30 متر', price: 33, currency: 'SAR', qty: 27, cat: 'بلاستيكية' },
        { id: 4, name: 'لفة بيب كهرباء 20 متر', price: 22, currency: 'SAR', qty: 14, cat: 'بلاستيكية' },
        { id: 5, name: 'لفة بيب كهرباء 10 متر', price: 11, currency: 'SAR', qty: 35, cat: 'بلاستيكية' }
    ],
    invoices: [],
    receipts: [],
    returns: [],
    accounts: {} 
};

function saveDB() { 
    localStorage.setItem(DB_NAME, JSON.stringify(db)); 
    updateDashboard(); 
}

let currentUser = null;
let currentInvoiceItems = [];
let currentReturnItems = [];

document.addEventListener('DOMContentLoaded', () => {
    initAuth();
    initNavigation();
    initForms();
    setupAutocomplete();
});

// --- Auth & Roles ---
function initAuth() {
    const form = document.getElementById('login-form');
    if (form) {
        form.onsubmit = (e) => {
            e.preventDefault();
            const u = document.getElementById('username').value;
            const p = document.getElementById('password').value;
            const user = db.users.find(x => x.username === u && x.pass === p);
            if (user) login(user); else alert('خطأ في البيانات');
        };
    }
    document.getElementById('logout-btn').onclick = () => { 
        currentUser = null; 
        document.getElementById('app-container').style.display = 'none'; 
        document.getElementById('login-overlay').style.display = 'flex'; 
        document.body.className = 'login-body';
    };
}

function login(user) {
    currentUser = user;
    document.getElementById('login-overlay').style.display = 'none';
    document.getElementById('app-container').style.display = 'block';
    document.getElementById('display-user-name').innerText = user.fullname;
    document.getElementById('user-role-display').innerText = `(${user.role === 'admin' ? 'مدير' : user.role === 'sales' ? 'مبيعات' : 'محاسب'})`;
    
    const userNav = document.querySelector('li[data-target="users-manage"]');
    if (userNav) userNav.style.display = user.role === 'admin' ? 'flex' : 'none';
    
    document.body.className = user.role;
    updateDashboard();
    renderAll();
}

function initNavigation() {
    document.querySelectorAll('.nav-menu li[data-target]').forEach(li => {
        li.onclick = () => {
            if (li.dataset.target === 'users-manage' && currentUser.role !== 'admin') return alert('صلاحية المدير فقط');
            document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
            document.getElementById(li.dataset.target).classList.add('active');
            document.querySelectorAll('.nav-menu li').forEach(i => i.classList.remove('active'));
            li.classList.add('active');
            if (li.dataset.target === 'all-balances') renderAllBalances();
        };
    });
}

// دالة لاستخراج الرقم التسلسلي التلقائي بناءً على آخر حركة
function generateNextId(collection) {
    if (!collection || collection.length === 0) return 1001; // يبدأ الترقيم من 1001 كشكل احترافي
    let max = 0;
    collection.forEach(item => {
        let num = parseInt(item.id); // تحويل الايدي إلى رقم لتجنب النصوص
        if (!isNaN(num) && num > max) {
            max = num;
        }
    });
    return max > 0 ? max + 1 : 1001;
}

// --- Invoice Management ---
function openInvoiceModal() {
    currentInvoiceItems = [];
    document.getElementById('invoice-form').reset();
    document.getElementById('invoice-items-body').innerHTML = '';
    document.getElementById('inv-final-total').innerText = '0';
    // توليد الرقم التلقائي للفاتورة
    document.getElementById('inv-num-manual').value = generateNextId(db.invoices);
    openModal('invoice-modal');
}

function addInvoiceItem() {
    const prodName = document.getElementById('inv-prod-search').value;
    const qtyInput = document.getElementById('inv-qty-entry').value;
    const qty = parseInt(qtyInput);
    const curr = document.getElementById('inv-currency').value;
    const prod = db.products.find(p => p.name === prodName && p.currency === curr);
    if (!prod) return alert('المنتج غير موجود');
    if (!qty || qty <= 0) return alert('كمية غير صحيحة');
    if (prod.qty < qty) return alert('الكمية غير كافية');
    
    const existing = currentInvoiceItems.find(i => i.prodId === prod.id);
    if (existing) {
        existing.qty += qty;
        existing.total = existing.qty * existing.price;
    } else {
        currentInvoiceItems.push({ prodId: prod.id, name: prod.name, price: prod.price, qty, total: prod.price * qty });
    }
    renderInvoiceItems();
    document.getElementById('inv-prod-search').value = '';
    document.getElementById('inv-qty-entry').value = '';
}

function renderInvoiceItems() {
    const tbody = document.getElementById('invoice-items-body');
    tbody.innerHTML = currentInvoiceItems.map((item, idx) => `
        <tr><td>${item.name}</td><td>${item.price}</td><td>${item.qty}</td><td>${item.total}</td><td><button type="button" class="btn-danger" style="padding:5px 10px" onclick="removeInvItem(${idx})">×</button></td></tr>
    `).join('');
    document.getElementById('inv-final-total').innerText = currentInvoiceItems.reduce((s, i) => s + i.total, 0);
}

function removeInvItem(idx) { currentInvoiceItems.splice(idx, 1); renderInvoiceItems(); }

function saveInvoice(e) {
    e.preventDefault();
    const prodName = document.getElementById('inv-prod-search').value;
    const qtyInput = document.getElementById('inv-qty-entry').value;
    if (prodName && qtyInput) addInvoiceItem();
    if (currentInvoiceItems.length === 0) return alert('أضف أصنافاً');
    const custName = document.getElementById('inv-cust-search').value;
    let customer = db.customers.find(c => c.name === custName);
    if (!customer) {
        customer = { id: Date.now(), name: custName, phone: '000000000', address: 'مضاف تلقائياً' };
        db.customers.push(customer);
    }
    const invNum = document.getElementById('inv-num-manual').value;
    if (db.invoices.some(i => i.id == invNum)) return alert('رقم الفاتورة مكرر، يرجى تغييره');
    const curr = document.getElementById('inv-currency').value;
    const total = currentInvoiceItems.reduce((s, i) => s + i.total, 0);
    const date = new Date().toISOString().split('T')[0];
    db.invoices.push({ id: invNum, customerId: customer.id, customerName: customer.name, date, items: [...currentInvoiceItems], total, currency: curr });
    currentInvoiceItems.forEach(item => {
        const p = db.products.find(x => x.id === item.prodId);
        if (p) p.qty -= item.qty;
    });
    addTransaction(customer.id, curr, { date, desc: `فاتورة مبيعات رقم ${invNum}`, debit: total, credit: 0, ref: invNum, type: 'invoice' });
    saveDB(); renderAll(); closeModal('invoice-modal');
}

// --- Returns Management ---
function openReturnModal() {
    document.getElementById('return-form').reset();
    document.getElementById('return-items-selection').innerHTML = '<p style="text-align:center; color:#7f8c8d;">أدخل رقم الفاتورة لعرض الأصناف...</p>';
    currentReturnItems = [];
    renderReturnItems();
    // توليد الرقم التلقائي للمرتجع
    document.getElementById('ret-num-manual').value = generateNextId(db.returns);
    openModal('return-modal');
}

function loadInvoiceForReturn() {
    const invNum = document.getElementById('ret-inv-num').value;
    const invoice = db.invoices.find(i => i.id == invNum);
    const container = document.getElementById('return-items-selection');
    container.innerHTML = '';
    currentReturnItems = [];
    renderReturnItems();
    if (invoice) {
        let html = '<table class="data-table" style="margin:0"><thead><tr><th>المنتج</th><th>الكمية الأصلية</th><th>إضافة</th></tr></thead><tbody>';
        invoice.items.forEach((item, idx) => {
            html += `<tr><td>${item.name}</td><td>${item.qty}</td><td><button type="button" class="btn-primary" onclick="addReturnItem('${invNum}', ${idx})">إضافة</button></td></tr>`;
        });
        html += '</tbody></table>';
        container.innerHTML = html;
    } else if(invNum.length > 0) {
        container.innerHTML = '<p style="text-align:center; color:#e74c3c;">رقم الفاتورة غير صحيح أو غير موجود!</p>';
    }
}

function addReturnItem(invNum, itemIdx) {
    const invoice = db.invoices.find(i => i.id == invNum);
    const item = invoice.items[itemIdx];
    const existing = currentReturnItems.find(i => i.prodId === item.prodId);
    if (existing) {
        if (existing.qty < item.qty) { existing.qty += 1; existing.total = existing.qty * existing.price; }
    } else {
        currentReturnItems.push({ prodId: item.prodId, name: item.name, price: item.price, qty: 1, total: item.price });
    }
    renderReturnItems();
}

function renderReturnItems() {
    const tbody = document.getElementById('return-items-body');
    tbody.innerHTML = currentReturnItems.map((item, idx) => `
        <tr><td>${item.name}</td><td>${item.price}</td>
        <td><input type="number" value="${item.qty}" style="width:60px" onchange="updateReturnQty(${idx}, this.value, ${item.prodId}, '${document.getElementById('ret-inv-num').value}')"></td>
        <td>${item.total}</td><td><button type="button" class="btn-danger" style="padding:5px 10px" onclick="removeReturnItem(${idx})">×</button></td></tr>
    `).join('');
    document.getElementById('ret-final-total').innerText = currentReturnItems.reduce((s, i) => s + i.total, 0);
}

function updateReturnQty(idx, val, prodId, invNum) {
    const qty = parseInt(val);
    const invoice = db.invoices.find(i => i.id == invNum);
    const originalItem = invoice.items.find(i => i.prodId === prodId);
    if (qty > 0 && qty <= originalItem.qty) {
        currentReturnItems[idx].qty = qty;
        currentReturnItems[idx].total = qty * currentReturnItems[idx].price;
        renderReturnItems();
    } else { alert('تجاوزت الكمية الأصلية'); renderReturnItems(); }
}

function removeReturnItem(idx) { currentReturnItems.splice(idx, 1); renderReturnItems(); }

function saveReturn(e) {
    e.preventDefault();
    if (currentReturnItems.length === 0) return alert('أضف أصنافاً للمرتجع');
    const invNum = document.getElementById('ret-inv-num').value;
    const invoice = db.invoices.find(i => i.id == invNum);
    const retNum = document.getElementById('ret-num-manual').value;
    if (db.returns.some(r => r.id == retNum)) return alert('رقم المرتجع مكرر');
    const total = currentReturnItems.reduce((s, i) => s + i.total, 0);
    const date = new Date().toISOString().split('T')[0];
    db.returns.push({ id: retNum, invId: invNum, customerName: invoice.customerName, items: [...currentReturnItems], amount: total, currency: invoice.currency, date });
    currentReturnItems.forEach(item => {
        const p = db.products.find(x => x.id === item.prodId);
        if (p) p.qty += item.qty;
    });
    addTransaction(invoice.customerId, invoice.currency, { date, desc: `مرتجع مبيعات رقم ${invNum}`, debit: 0, credit: total, ref: retNum, type: 'return' });
    saveDB(); renderAll(); closeModal('return-modal');
}

// --- Receipt Management ---
function openReceiptModal() {
    document.getElementById('receipt-form').reset();
    // توليد الرقم التلقائي للسند
    document.getElementById('rec-num-manual').value = generateNextId(db.receipts);
    openModal('receipt-modal');
}

function saveReceipt(e) {
    e.preventDefault();
    const custName = document.getElementById('rec-cust-search').value;
    let customer = db.customers.find(c => c.name === custName);
    if (!customer) { customer = { id: Date.now(), name: custName, phone: '000', address: '' }; db.customers.push(customer); }
    const recNum = document.getElementById('rec-num-manual').value;
    if (db.receipts.some(r => r.id == recNum)) return alert('رقم السند مكرر');
    const amount = parseFloat(document.getElementById('rec-amount').value);
    const curr = document.getElementById('rec-currency').value;
    const date = new Date().toISOString().split('T')[0];
    db.receipts.push({ id: recNum, customerId: customer.id, customerName: customer.name, amount, currency: curr, date });
    addTransaction(customer.id, curr, { date, desc: `سند قبض رقم ${recNum}`, debit: 0, credit: amount, ref: recNum, type: 'receipt' });
    saveDB(); renderAll(); closeModal('receipt-modal');
}

// --- Detail View ---
function viewDetail(type, ref) {
    let content = '';
    if (type === 'invoice') {
        const inv = db.invoices.find(x => x.id == ref);
        if (inv) {
            content = `
                <div class="print-area">
                    <div class="print-header"><h2>فاتورة مبيعات رقم: ${ref}</h2><p>التاريخ: ${inv.date}</p></div>
                    <p>العميل: <strong>${inv.customerName}</strong></p>
                    <table class="data-table" style="margin-top:20px">
                        <thead><tr><th>المنتج</th><th>السعر</th><th>الكمية</th><th>الإجمالي</th></tr></thead>
                        <tbody>${inv.items.map(i => `<tr><td>${i.name}</td><td>${i.price}</td><td>${i.qty}</td><td>${i.total}</td></tr>`).join('')}</tbody>
                    </table>
                    <h3 style="text-align:left; margin-top:20px;">الإجمالي: ${inv.total} ${inv.currency}</h3>
                </div>`;
        }
    } else if (type === 'receipt') {
        const rec = db.receipts.find(r => r.id == ref);
        if (rec) {
            content = `
                <div class="print-area">
                    <div class="print-header"><h2>سند قبض رقم: ${ref}</h2><p>التاريخ: ${rec.date}</p></div>
                    <div style="text-align:center; padding:30px; border:2px solid #eee; border-radius:15px; margin-top:20px;">
                        <p style="font-size:1.2rem;">استلمنا من الأخ: <strong>${rec.customerName}</strong></p>
                        <p style="font-size:1.5rem; margin:20px 0;">مبلغ وقدره: <strong>${rec.amount} ${rec.currency}</strong></p>
                        <div style="display:flex; justify-content:space-around; margin-top:40px;">
                            <p>توقيع المستلم: ............</p><p>توقيع المحاسب: ............</p>
                        </div>
                    </div>
                </div>`;
        }
    } else if (type === 'return') {
        const ret = db.returns.find(r => r.id == ref);
        if (ret) {
            content = `
                <div class="print-area">
                    <div class="print-header"><h2>مرتجع مبيعات رقم: ${ref}</h2><p>تاريخ المرتجع: ${ret.date}</p></div>
                    <p>العميل: <strong>${ret.customerName}</strong> | الفاتورة الأصلية: ${ret.invId}</p>
                    <table class="data-table" style="margin-top:20px">
                        <thead><tr><th>المنتج</th><th>السعر</th><th>الكمية المرتجعة</th><th>الإجمالي</th></tr></thead>
                        <tbody>${ret.items.map(i => `<tr><td>${i.name}</td><td>${i.price}</td><td>${i.qty}</td><td>${i.total}</td></tr>`).join('')}</tbody>
                    </table>
                    <h3 style="text-align:left; margin-top:20px;">إجمالي المرتجع: ${ret.amount} ${ret.currency}</h3>
                </div>`;
        }
    }
    document.getElementById('detail-modal-body').innerHTML = content;
    openModal('detail-modal');
}

// --- Dashboard ---
function updateDashboard() {
    document.getElementById('stat-customers').innerText = db.customers.length;
    const sales = { YER: 0, SAR: 0, USD: 0 };
    db.invoices.forEach(i => sales[i.currency] += i.total);
    document.getElementById('stat-sales').innerText = db.invoices.length;
    document.getElementById('stat-sales-total').innerHTML = `
        <div class="curr-stat"><span>YEM:</span> ${sales.YER}</div>
        <div class="curr-stat"><span>SAR:</span> ${sales.SAR}</div>
        <div class="curr-stat"><span>USD:</span> ${sales.USD}</div>`;
    const recs = { YER: 0, SAR: 0, USD: 0 };
    db.receipts.forEach(r => recs[r.currency] += r.amount);
    document.getElementById('stat-receipts').innerText = db.receipts.length;
    document.getElementById('stat-receipts-total').innerHTML = `
        <div class="curr-stat"><span>YEM:</span> ${recs.YER}</div>
        <div class="curr-stat"><span>SAR:</span> ${recs.SAR}</div>
        <div class="curr-stat"><span>USD:</span> ${recs.USD}</div>`;
}

// --- Helpers & UI ---
function openModal(id) { document.getElementById(id).style.display = 'block'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }
function renderAll() { renderCustomers(); renderProducts(); renderInvoices(); renderReceipts(); renderReturns(); renderUsers(); }

function renderCustomers() {
    document.getElementById('customer-table-body').innerHTML = db.customers.map(c => `<tr><td>${c.id.toString().slice(-5)}</td><td>${c.name}</td><td>${c.phone}</td><td>${c.address}</td><td><button class="btn-primary" onclick="editCust(${c.id})">تعديل</button> <button class="btn-danger" onclick="deleteCustomer(${c.id})">حذف</button></td></tr>`).join('');
}
function renderProducts() {
    document.getElementById('product-table-body').innerHTML = db.products.map(p => `<tr><td>${p.name}</td><td>${p.price}</td><td>${p.currency}</td><td>${p.qty}</td><td>${p.cat}</td><td><button class="btn-primary" onclick="editProd(${p.id})">تعديل</button> <button class="btn-danger" onclick="deleteProd(${p.id})">حذف</button></td></tr>`).join('');
}
function renderInvoices() {
    document.getElementById('invoice-table-body').innerHTML = db.invoices.map(i => `<tr><td>${i.id}</td><td>${i.customerName}</td><td>${i.date}</td><td>${i.total}</td><td>${i.currency}</td><td><button class="btn-primary" onclick="viewDetail('invoice', '${i.id}')">عرض</button></td></tr>`).join('');
}
function renderReceipts() {
    document.getElementById('receipt-table-body').innerHTML = db.receipts.map(r => `<tr><td>${r.id}</td><td>${r.customerName}</td><td>${r.date}</td><td>${r.amount}</td><td>${r.currency}</td><td><button class="btn-primary" onclick="viewDetail('receipt', '${r.id}')">عرض</button></td></tr>`).join('');
}
function renderReturns() {
    document.getElementById('return-table-body').innerHTML = db.returns.map(r => `<tr><td>${r.id}</td><td>${r.customerName}</td><td>${r.date}</td><td>${r.amount}</td><td>${r.currency}</td><td><button class="btn-primary" onclick="viewDetail('return', '${r.id}')">عرض</button></td></tr>`).join('');
}
function renderUsers() {
    document.getElementById('users-table-body').innerHTML = db.users.map(u => `<tr><td>${u.username}</td><td>${u.fullname}</td><td>${u.role}</td><td><button class="btn-primary" onclick="editUser(${u.id})">تعديل</button> <button class="btn-danger" onclick="deleteUser(${u.id})">حذف</button></td></tr>`).join('');
}

// --- Account Statement ---
function loadAccountStatement() {
    const custName = document.getElementById('acc-search-cust').value;
    const curr = document.getElementById('acc-currency').value;
    const fromDate = document.getElementById('acc-from').value;
    const toDate = document.getElementById('acc-to').value;
    
    const customer = db.customers.find(c => c.name === custName);
    if (!customer) return alert('رجاءً اختر اسم العميل من القائمة');
    
    let trans = db.accounts[`${customer.id}_${curr}`] || [];
    
    if (fromDate || toDate) {
        trans = trans.filter(t => {
            const tDate = t.date;
            if (fromDate && tDate < fromDate) return false;
            if (toDate && tDate > toDate) return false;
            return true;
        });
    }

    let bal = 0;
    document.getElementById('statement-table-body').innerHTML = trans.map(t => {
        bal += (t.debit - t.credit);
        return `<tr><td>${t.date}</td><td><a href="#" onclick="viewDetail('${t.type}', '${t.ref}')" style="color:var(--primary); text-decoration:none; font-weight:bold;">${t.desc}</a></td><td>${t.debit}</td><td>${t.credit}</td><td>${bal}</td></tr>`;
    }).join('');
    
    document.getElementById('print-cust-name').innerText = `العميل: ${customer.name} (${curr})`;
    document.getElementById('print-balance-summary').innerText = `الرصيد النهائي: ${bal}`;
    document.getElementById('print-period').innerText = (fromDate || toDate) ? `الفترة من: ${fromDate || 'البداية'} إلى: ${toDate || 'اليوم'}` : '';
    document.getElementById('statement-area').style.display = 'block';
}

function renderAllBalances() {
    const curr = document.getElementById('balance-currency').value;
    document.getElementById('balance-title-curr').innerText = curr;
    document.getElementById('all-balances-table-body').innerHTML = db.customers.map(c => {
        const trans = db.accounts[`${c.id}_${curr}`] || [];
        const bal = trans.reduce((s, t) => s + (t.debit - t.credit), 0);
        return `<tr><td>${c.name}</td><td>${trans.reduce((s, t) => s + t.debit, 0)}</td><td>${trans.reduce((s, t) => s + t.credit, 0)}</td><td>${bal}</td></tr>`;
    }).join('');
}

function addTransaction(custId, curr, entry) {
    const key = `${custId}_${curr}`;
    if (!db.accounts[key]) db.accounts[key] = [];
    db.accounts[key].push(entry);
}

function initForms() {
    document.getElementById('customer-form').onsubmit = saveCustomer;
    document.getElementById('product-form').onsubmit = addProduct;
    document.getElementById('invoice-form').onsubmit = saveInvoice;
    document.getElementById('receipt-form').onsubmit = saveReceipt;
    document.getElementById('return-form').onsubmit = saveReturn;
    document.getElementById('user-form').onsubmit = saveUser;
}

function setupAutocomplete() {
    autocomplete(document.getElementById('inv-cust-search'), () => db.customers.map(c => c.name));
    autocomplete(document.getElementById('rec-cust-search'), () => db.customers.map(c => c.name));
    autocomplete(document.getElementById('acc-search-cust'), () => db.customers.map(c => c.name));
    autocomplete(document.getElementById('inv-prod-search'), () => {
        const curr = document.getElementById('inv-currency').value;
        return db.products.filter(p => p.currency === curr).map(p => p.name);
    });
}

function autocomplete(inp, getArr) {
    if (!inp) return;
    inp.addEventListener("input", function() {
        let a, b, val = this.value;
        closeAllLists();
        if (!val) return false;
        a = document.createElement("DIV");
        a.setAttribute("class", "autocomplete-items");
        this.parentNode.appendChild(a);
        const arr = getArr();
        for (let i = 0; i < arr.length; i++) {
            if (arr[i].includes(val)) {
                b = document.createElement("DIV");
                b.innerHTML = `<i class="fas fa-user" style="color:#7f8c8d; margin-left:8px;"></i> <span>${arr[i]}</span>`;
                b.addEventListener("click", () => { inp.value = arr[i]; closeAllLists(); });
                a.appendChild(b);
            }
        }
    });
    function closeAllLists() { const x = document.getElementsByClassName("autocomplete-items"); for (let i = 0; i < x.length; i++) x[i].remove(); }
    document.addEventListener("click", closeAllLists);
}

function deleteCustomer(id) { 
    const hasInvoices = db.invoices.some(inv => inv.customerId == id);
    const hasReceipts = db.receipts.some(rec => rec.customerId == id);
    
    if (hasInvoices || hasReceipts) {
        alert('عفواً، لا يمكن حذف هذا العميل لوجود حركات مالية (فواتير أو سندات) مرتبطة به.');
        return; 
    }

    if (confirm('هل أنت متأكد من رغبتك في حذف هذا العميل؟')) {
        db.customers = db.customers.filter(c => c.id != id); 
        saveDB(); 
        renderCustomers(); 
    }
}

function deleteProd(id) { db.products = db.products.filter(p => p.id != id); saveDB(); renderProducts(); }
function deleteUser(id) { if (id == 1) return; db.users = db.users.filter(u => u.id != id); saveDB(); renderUsers(); }

function openCustomerModal() { 
    document.getElementById('customer-form').reset();
    document.getElementById('edit-cust-id').value = '';
    document.getElementById('cust-modal-title').innerText = 'إضافة عميل';
    openModal('customer-modal'); 
}

function openProductModal() {
    document.getElementById('product-form').reset();
    document.getElementById('edit-prod-id').value = '';
    document.getElementById('prod-modal-title').innerText = 'إضافة منتج';
    openModal('product-modal');
}

function openUserModal() {
    document.getElementById('user-form').reset();
    document.getElementById('edit-user-id').value = '';
    document.getElementById('user-modal-title').innerText = 'إضافة مستخدم';
    openModal('user-modal');
}

function editCust(id) {
    const c = db.customers.find(x => x.id == id);
    if (!c) return;
    document.getElementById('edit-cust-id').value = c.id;
    document.getElementById('cust_name').value = c.name;
    document.getElementById('cust_phone').value = c.phone;
    document.getElementById('cust_address').value = c.address;
    document.getElementById('cust-modal-title').innerText = 'تعديل بيانات العميل';
    openModal('customer-modal');
}

function editProd(id) {
    const p = db.products.find(x => x.id == id);
    if (!p) return;
    document.getElementById('edit-prod-id').value = p.id;
    document.getElementById('prod_name').value = p.name;
    document.getElementById('prod_price').value = p.price;
    document.getElementById('prod_currency').value = p.currency;
    document.getElementById('prod_qty').value = p.qty;
    document.getElementById('prod_cat').value = p.cat;
    document.getElementById('prod-modal-title').innerText = 'تعديل بيانات المنتج';
    openModal('product-modal');
}

function editUser(id) {
    const u = db.users.find(x => x.id == id);
    if (!u) return;
    document.getElementById('edit-user-id').value = u.id;
    document.getElementById('new_username').value = u.username;
    document.getElementById('new_password').value = u.pass;
    document.getElementById('new_fullname').value = u.fullname;
    document.getElementById('new_role').value = u.role;
    document.getElementById('user-modal-title').innerText = 'تعديل بيانات المستخدم';
    openModal('user-modal');
}

function printSection(elementId) {
    document.querySelectorAll('.active-print').forEach(el => el.classList.remove('active-print'));
    const target = document.getElementById(elementId);
    if (target) {
        target.classList.add('active-print');
        window.print();
    }
}

function saveCustomer(e) {
    e.preventDefault();
    const id = document.getElementById('edit-cust-id').value;
    const name = document.getElementById('cust_name').value;
    const phone = document.getElementById('cust_phone').value;
    const address = document.getElementById('cust_address').value;
    if (id) {
        const idx = db.customers.findIndex(c => c.id == id);
        db.customers[idx] = { ...db.customers[idx], name, phone, address };
    } else {
        db.customers.push({ id: Date.now(), name, phone, address });
    }
    saveDB(); renderCustomers(); closeModal('customer-modal');
}

function addProduct(e) {
    e.preventDefault();
    const id = document.getElementById('edit-prod-id').value;
    const name = document.getElementById('prod_name').value;
    const price = parseFloat(document.getElementById('prod_price').value);
    const currency = document.getElementById('prod_currency').value;
    const qty = parseInt(document.getElementById('prod_qty').value);
    const cat = document.getElementById('prod_cat').value;
    if (id) {
        const idx = db.products.findIndex(p => p.id == id);
        db.products[idx] = { ...db.products[idx], name, price, currency, qty, cat };
    } else {
        const existing = db.products.find(p => p.name === name && p.currency === currency);
        if (existing) { existing.qty += qty; existing.price = price; }
        else { db.products.push({ id: Date.now(), name, price, currency, qty, cat }); }
    }
    saveDB(); renderProducts(); closeModal('product-modal');
}

function saveUser(e) {
    e.preventDefault();
    const id = document.getElementById('edit-user-id').value;
    const username = document.getElementById('new_username').value;
    const pass = document.getElementById('new_password').value;
    const fullname = document.getElementById('new_fullname').value;
    const role = document.getElementById('new_role').value;
    if (role === 'admin' && (!id || id != 1)) return alert('مدير واحد فقط');
    if (id) {
        const idx = db.users.findIndex(u => u.id == id);
        db.users[idx] = { ...db.users[idx], username, pass, fullname, role };
    } else {
        db.users.push({ id: Date.now(), username, pass, fullname, role });
    }
    saveDB(); renderUsers(); closeModal('user-modal');
}