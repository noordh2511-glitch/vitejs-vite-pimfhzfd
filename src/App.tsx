import { useState, useEffect } from 'react';
import { db } from './firebaseConfig';
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  Timestamp,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  where,
} from 'firebase/firestore';
import './index.css';

// --- Types ---
interface User {
  id: string;
  username: string;
  fullName: string;
  role: 'admin' | 'employee';
  createdAt: any;
}

interface Product {
  id: string;
  name: string;
  mainCategory: string;
  subCategory: string;
  fullServicePrice: number;
  availableServices: string[];
  description: string;
  createdAt: any;
  createdBy?: string;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  totalSpent: number;
  visitCount: number;
  lastVisit: any;
  notes?: string;
  createdAt: any;
  customerType: 'regular' | 'vip' | 'corporate';
  createdBy?: string;
}

interface CartItem {
  id: number;
  productId: string;
  name: string;
  mainCategory: string;
  subCategory: string;
  serviceType: string;
  serviceTypeName: string;
  qty: number;
  price: number;
  total: number;
  itemNote: string;
  hasStains: boolean;
  isUrgent: boolean;
  description: string;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  clientName: string;
  clientPhone: string;
  items: CartItem[];
  totalAmount: number;
  amountPaidAtStart: number;
  remainingAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  deliveryDate: string;
  createdAt: any;
  createdBy: string;
  customerId?: string;
  shiftId?: string;
}

interface Expense {
  id: string;
  name: string;
  amount: number;
  category: string;
  description?: string;
  date: string;
  createdAt: any;
  createdBy: string;
  paymentMethod: string;
}

interface Shift {
  id: string;
  shiftNumber: string;
  userId: string;
  userName: string;
  startTime: any;
  endTime?: any;
  startingCash: number;
  endingCash?: number;
  totalSales: number;
  totalExpenses: number;
  totalCash: number;
  totalVisa: number;
  totalCliq: number;
  status: 'open' | 'closed';
  notes?: string;
  createdAt: any;
}

// --- Constants ---
const SHOP_NAME = 'بيت الغسيل والكوي';
const SHOP_PHONE = '0791112838';
const SHOP_ADDR = 'ناعور - مجمع سعود التجاري';

const USER_ROLES = {
  ADMIN: 'admin',
  EMPLOYEE: 'employee',
} as const;

const MAIN_CATEGORIES = [
  { id: 'clothes', name: 'ملابس', icon: '👕' },
  { id: 'curtains', name: 'حرامات', icon: '🪟' },
  { id: 'blankets', name: 'برادي', icon: '🛏️' },
  { id: 'sheets', name: 'شراشف', icon: '🛌' },
  { id: 'carpets', name: 'سجاد', icon: '🧹' },
  { id: 'tailoring', name: 'خياطة', icon: '🪡' },
] as const;

const SERVICE_TYPES = [
  { id: 'wash-iron', name: 'غسيل وكوي', priceMultiplier: 1.0 },
  { id: 'wash-only', name: 'غسيل فقط', priceMultiplier: 0.7 },
  { id: 'iron-only', name: 'كوي فقط', priceMultiplier: 0.5 },
] as const;

const EXPENSE_CATEGORIES = [
  'مواد تنظيف',
  'كهرباء وماء',
  'رواتب',
  'إيجار',
  'صيانة',
  'نقل',
  'إعلانات',
  'مصروفات مكتبية',
  'أخرى',
] as const;

const ORDER_STATUSES = [
  { id: 'preparing', name: 'تحت التجهيز', color: '#f59e0b' },
  { id: 'ready', name: 'جاهز للاستلام', color: '#3b82f6' },
  { id: 'delivered', name: 'تم الاستلام', color: '#10b981' },
  { id: 'cancelled', name: 'ملغية', color: '#ef4444' },
] as const;

const PAYMENT_METHODS = [
  { id: 'cash', name: '💵 كاش', color: '#10b981' },
  { id: 'visa', name: '💳 فيزا', color: '#3b82f6' },
  { id: 'cliq', name: '📱 كليك', color: '#8b5cf6' },
] as const;

type ViewType =
  | 'pos'
  | 'crm'
  | 'reports'
  | 'shifts'
  | 'expenses'
  | 'archive'
  | 'settings';
type ReportType = 'daily' | 'weekly' | 'monthly' | 'yearly';

function App() {
  // --- Authentication ---
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // --- Navigation ---
  const [currentView, setCurrentView] = useState<ViewType>('pos');

  // --- Data ---
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);

  // --- POS ---
  const [cart, setCart] = useState<CartItem[]>([]);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [partialPaymentAmount, setPartialPaymentAmount] = useState('');

  // --- Filters ---
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // --- Modals ---
  const [showTailoringModal, setShowTailoringModal] = useState(false);
  const [tailoringDetails, setTailoringDetails] = useState('');
  const [tailoringPrice, setTailoringPrice] = useState('');

  // --- New Data ---
  const [newExpense, setNewExpense] = useState({
    name: '',
    amount: '',
    category: 'مواد تنظيف',
    description: '',
    paymentMethod: 'cash',
  });

  const [newProduct, setNewProduct] = useState({
    name: '',
    mainCategory: 'clothes',
    subCategory: '',
    fullServicePrice: '',
    description: '',
  });

  const [newCustomer, setNewCustomer] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    customerType: 'regular' as const,
  });

  // --- Reports ---
  const [reportType, setReportType] = useState<ReportType>('daily');
  const [reportData, setReportData] = useState<{
    period: ReportType;
    totalRevenue: number;
    invoiceCount: number;
    averageInvoice: number;
    paymentBreakdown: { cash: number; visa: number; cliq: number };
  } | null>(null);

  // --- Shift ---
  const [startingCash, setStartingCash] = useState('');

  // --- Archive Filters ---
  const [archiveFilters, setArchiveFilters] = useState({
    startDate: '',
    endDate: '',
    status: 'all',
    paymentMethod: 'all',
  });

  // --- Effects ---
  useEffect(() => {
    const savedUser = localStorage.getItem('dryCleanUser');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        setCurrentUser(user);
        setIsLoggedIn(true);
      } catch (error) {
        console.error('Error parsing saved user:', error);
      }
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn && currentUser) {
      loadAllData();
    }
  }, [isLoggedIn, currentUser]);

  useEffect(() => {
    if (paymentStatus !== 'partial') {
      setPartialPaymentAmount('');
    }
  }, [paymentStatus]);

  // --- Data Loading ---
  const loadAllData = () => {
    const unsubscribeProducts = onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Product[];
        setProducts(data);
      }
    );

    const unsubscribeCustomers = onSnapshot(
      collection(db, 'customers'),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Customer[];
        setCustomers(data);
      }
    );

    const unsubscribeInvoices = onSnapshot(
      query(collection(db, 'invoices'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Invoice[];
        setInvoices(data);
      }
    );

    const unsubscribeExpenses = onSnapshot(
      query(collection(db, 'expenses'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Expense[];
        setExpenses(data);
      }
    );

    const unsubscribeShifts = onSnapshot(
      query(collection(db, 'shifts'), orderBy('startTime', 'desc')),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Shift[];
        setShifts(data);

        // Check for active shift
        const activeShift = data.find((shift) => shift.status === 'open');
        if (activeShift) {
          setCurrentShift(activeShift);
        }
      }
    );

    return () => {
      unsubscribeProducts();
      unsubscribeCustomers();
      unsubscribeInvoices();
      unsubscribeExpenses();
      unsubscribeShifts();
    };
  };

  // --- Authentication ---
  const handleLogin = async () => {
    if (!loginUsername || !loginPassword) {
      alert('الرجاء إدخال اسم المستخدم وكلمة المرور');
      return;
    }

    // Demo login for testing
    if (loginUsername === 'admin' && loginPassword === '123456') {
      const user: User = {
        id: 'demo-admin',
        username: 'admin',
        fullName: 'مدير النظام',
        role: 'admin',
        createdAt: Timestamp.now(),
      };

      setCurrentUser(user);
      setIsLoggedIn(true);
      localStorage.setItem('dryCleanUser', JSON.stringify(user));
      setLoginUsername('');
      setLoginPassword('');
      alert('تم تسجيل الدخول بنجاح!');
      return;
    }

    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('username', '==', loginUsername));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        alert('اسم المستخدم أو كلمة المرور غير صحيحة');
        return;
      }

      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data();

      if (userData.password === loginPassword) {
        const user: User = {
          id: userDoc.id,
          username: userData.username,
          fullName: userData.fullName,
          role: userData.role,
          createdAt: userData.createdAt,
        };

        setCurrentUser(user);
        setIsLoggedIn(true);
        localStorage.setItem('dryCleanUser', JSON.stringify(user));

        setLoginUsername('');
        setLoginPassword('');
        alert('تم تسجيل الدخول بنجاح!');
      } else {
        alert('اسم المستخدم أو كلمة المرور غير صحيحة');
      }
    } catch (error) {
      console.error('Login error:', error);
      alert('حدث خطأ أثناء تسجيل الدخول');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsLoggedIn(false);
    localStorage.removeItem('dryCleanUser');
    setCurrentView('pos');
  };

  const hasPermission = (requiredRole: string) => {
    if (!currentUser) return false;
    if (currentUser.role === USER_ROLES.ADMIN) return true;
    return currentUser.role === requiredRole;
  };

  // --- POS Functions ---
  const addToCart = (product: Product, serviceType: string = 'wash-iron') => {
    const service = SERVICE_TYPES.find((s) => s.id === serviceType);
    if (!service) return;

    const price = product.fullServicePrice * service.priceMultiplier;
    const existingItem = cart.find(
      (item) =>
        item.productId === product.id && item.serviceType === serviceType
    );

    if (existingItem) {
      setCart(
        cart.map((item) =>
          item.id === existingItem.id
            ? { ...item, qty: item.qty + 1, total: (item.qty + 1) * item.price }
            : item
        )
      );
    } else {
      const newItem: CartItem = {
        id: Date.now(),
        productId: product.id,
        name: product.name,
        mainCategory: product.mainCategory,
        subCategory: product.subCategory,
        serviceType,
        serviceTypeName: service.name,
        qty: 1,
        price,
        total: price,
        itemNote: '',
        hasStains: false,
        isUrgent: false,
        description: product.description || '',
      };
      setCart([...cart, newItem]);
    }
  };

  const addTailoringToCart = () => {
    if (!tailoringDetails || !tailoringPrice) {
      alert('الرجاء إدخال التفاصيل والسعر');
      return;
    }

    const price = Number(tailoringPrice);
    if (isNaN(price) || price <= 0) {
      alert('الرجاء إدخال سعر صحيح');
      return;
    }

    const newItem: CartItem = {
      id: Date.now(),
      productId: `tailoring-${Date.now()}`,
      name: 'خدمة خياطة',
      mainCategory: 'tailoring',
      subCategory: 'custom',
      serviceType: 'tailoring',
      serviceTypeName: 'خياطة',
      qty: 1,
      price,
      total: price,
      itemNote: tailoringDetails,
      hasStains: false,
      isUrgent: false,
      description: '',
    };

    setCart([...cart, newItem]);
    setShowTailoringModal(false);
    setTailoringDetails('');
    setTailoringPrice('');
  };

  const calculateCartTotal = () => {
    return cart.reduce((sum, item) => sum + item.total, 0);
  };

  const calculatePaidAmount = () => {
    const total = calculateCartTotal();
    if (paymentStatus === 'paid') return total;
    if (paymentStatus === 'partial') return Number(partialPaymentAmount) || 0;
    return 0;
  };

  const saveInvoice = async () => {
    if (!clientName || cart.length === 0) {
      alert('الرجاء إدخال اسم العميل وإضافة أصناف');
      return;
    }

    const total = calculateCartTotal();
    const paid = calculatePaidAmount();
    const remaining = total - paid;

    // Check or create customer
    let customerId = null;
    const existingCustomer = customers.find((c) => c.phone === clientPhone);

    if (existingCustomer) {
      customerId = existingCustomer.id;
      // Update customer stats
      await updateDoc(doc(db, 'customers', customerId), {
        totalSpent: (existingCustomer.totalSpent || 0) + total,
        visitCount: (existingCustomer.visitCount || 0) + 1,
        lastVisit: Timestamp.now(),
      });
    } else if (clientPhone) {
      // Create new customer
      const customerData = {
        name: clientName,
        phone: clientPhone,
        totalSpent: total,
        visitCount: 1,
        lastVisit: Timestamp.now(),
        customerType: 'regular',
        createdAt: Timestamp.now(),
        createdBy: currentUser?.fullName || currentUser?.username || 'System',
      };

      const customerRef = await addDoc(
        collection(db, 'customers'),
        customerData
      );
      customerId = customerRef.id;
    }

    const invoiceData = {
      invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
      clientName,
      clientPhone,
      items: cart,
      totalAmount: total,
      amountPaidAtStart: paid,
      remainingAmount: remaining,
      paymentMethod,
      paymentStatus,
      orderStatus: 'preparing',
      deliveryDate:
        deliveryDate ||
        new Date(Date.now() + 86400000).toISOString().split('T')[0],
      createdAt: Timestamp.now(),
      createdBy: currentUser?.fullName || currentUser?.username || 'System',
      customerId,
      shiftId: currentShift?.id,
    };

    try {
      await addDoc(collection(db, 'invoices'), invoiceData);

      // Reset form
      setCart([]);
      setClientName('');
      setClientPhone('');
      setDeliveryDate('');
      setPaymentMethod('cash');
      setPaymentStatus('paid');
      setPartialPaymentAmount('');

      alert('تم حفظ الفاتورة بنجاح');
    } catch (error) {
      console.error('Error saving invoice:', error);
      alert('حدث خطأ أثناء حفظ الفاتورة');
    }
  };

  // --- Shift Functions ---
  const openShift = async () => {
    if (!startingCash || isNaN(Number(startingCash))) {
      alert('الرجاء إدخال مبلغ نقدية أول المدة');
      return;
    }

    try {
      const shiftData: Omit<Shift, 'id'> = {
        shiftNumber: `SHIFT-${Date.now().toString().slice(-6)}`,
        userId: currentUser?.id || '',
        userName: currentUser?.fullName || currentUser?.username || '',
        startTime: Timestamp.now(),
        startingCash: Number(startingCash),
        totalSales: 0,
        totalExpenses: 0,
        totalCash: 0,
        totalVisa: 0,
        totalCliq: 0,
        status: 'open',
        createdAt: Timestamp.now(),
      };

      const docRef = await addDoc(collection(db, 'shifts'), shiftData);
      setCurrentShift({ id: docRef.id, ...shiftData });
      setStartingCash('');
      alert('تم فتح الشيفت بنجاح');
    } catch (error) {
      console.error('Error opening shift:', error);
      alert('حدث خطأ في فتح الشيفت');
    }
  };

  const closeShift = async () => {
    if (!currentShift) return;

    const endTime = Timestamp.now();

    // Calculate shift totals
    const shiftInvoices = invoices.filter((inv) => {
      const invTime = inv.createdAt?.toDate();
      const shiftStart = currentShift.startTime?.toDate();
      return (
        invTime && shiftStart && invTime >= shiftStart && inv.paymentMethod
      );
    });

    const totals = shiftInvoices.reduce(
      (acc: { cash: number; visa: number; cliq: number }, inv) => {
        if (inv.paymentMethod === 'cash')
          acc.cash += inv.amountPaidAtStart || 0;
        if (inv.paymentMethod === 'visa')
          acc.visa += inv.amountPaidAtStart || 0;
        if (inv.paymentMethod === 'cliq')
          acc.cliq += inv.amountPaidAtStart || 0;
        return acc;
      },
      { cash: 0, visa: 0, cliq: 0 }
    );

    const shiftExpenses = expenses.filter((exp) => {
      const expDate = new Date(exp.date);
      const shiftStart = currentShift.startTime?.toDate();
      return expDate && shiftStart && expDate >= shiftStart;
    });

    const totalExpenses = shiftExpenses.reduce(
      (sum, exp) => sum + exp.amount,
      0
    );
    const totalSales = shiftInvoices.reduce(
      (sum, inv) => sum + inv.totalAmount,
      0
    );

    const shiftUpdate = {
      endTime,
      totalSales,
      totalExpenses,
      totalCash: totals.cash,
      totalVisa: totals.visa,
      totalCliq: totals.cliq,
      status: 'closed' as const,
    };

    try {
      await updateDoc(doc(db, 'shifts', currentShift.id), shiftUpdate);

      // Archive the shift
      await addDoc(collection(db, 'shift_archive'), {
        ...currentShift,
        ...shiftUpdate,
        archivedAt: Timestamp.now(),
      });

      setCurrentShift(null);
      alert('تم إغلاق الشيفت بنجاح');
    } catch (error) {
      console.error('Error closing shift:', error);
      alert('حدث خطأ في إغلاق الشيفت');
    }
  };

  // --- Expense Functions ---
  const addExpense = async () => {
    if (!newExpense.name || !newExpense.amount) {
      alert('الرجاء إدخال اسم المصروف والمبلغ');
      return;
    }

    const expenseData: Omit<Expense, 'id'> = {
      name: newExpense.name,
      amount: Number(newExpense.amount),
      category: newExpense.category,
      description: newExpense.description,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: newExpense.paymentMethod,
      createdAt: Timestamp.now(),
      createdBy: currentUser?.fullName || currentUser?.username || 'System',
    };

    try {
      await addDoc(collection(db, 'expenses'), expenseData);

      setNewExpense({
        name: '',
        amount: '',
        category: 'مواد تنظيف',
        description: '',
        paymentMethod: 'cash',
      });

      alert('تم إضافة المصروف بنجاح');
    } catch (error) {
      console.error('Error adding expense:', error);
      alert('حدث خطأ في إضافة المصروف');
    }
  };

  // --- Product Functions ---
  const addProduct = async () => {
    if (!newProduct.name || !newProduct.fullServicePrice) {
      alert('الرجاء إدخال اسم المنتج والسعر');
      return;
    }

    const productData: Omit<Product, 'id'> = {
      name: newProduct.name,
      mainCategory: newProduct.mainCategory,
      subCategory: newProduct.subCategory,
      fullServicePrice: Number(newProduct.fullServicePrice),
      availableServices: ['wash-iron', 'wash-only', 'iron-only'],
      description: newProduct.description || '',
      createdAt: Timestamp.now(),
      createdBy: currentUser?.fullName || currentUser?.username || 'System',
    };

    try {
      await addDoc(collection(db, 'products'), productData);

      setNewProduct({
        name: '',
        mainCategory: 'clothes',
        subCategory: '',
        fullServicePrice: '',
        description: '',
      });

      alert('تم إضافة المنتج بنجاح');
    } catch (error) {
      console.error('Error adding product:', error);
      alert('حدث خطأ في إضافة المنتج');
    }
  };

  // --- Customer Functions ---
  const addCustomer = async () => {
    if (!newCustomer.name || !newCustomer.phone) {
      alert('الرجاء إدخال اسم العميل والهاتف');
      return;
    }

    const customerData: Omit<Customer, 'id'> = {
      name: newCustomer.name,
      phone: newCustomer.phone,
      email: newCustomer.email,
      address: newCustomer.address,
      totalSpent: 0,
      visitCount: 0,
      lastVisit: null,
      customerType: newCustomer.customerType,
      createdAt: Timestamp.now(),
      createdBy: currentUser?.fullName || currentUser?.username || 'System',
    };

    try {
      await addDoc(collection(db, 'customers'), customerData);

      setNewCustomer({
        name: '',
        phone: '',
        email: '',
        address: '',
        customerType: 'regular',
      });

      alert('تم إضافة العميل بنجاح');
    } catch (error) {
      console.error('Error adding customer:', error);
      alert('حدث خطأ في إضافة العميل');
    }
  };

  // --- Report Functions ---
  const generateReport = () => {
    let filteredInvoices = [...invoices];
    const now = new Date();

    switch (reportType) {
      case 'daily':
        const today = now.toISOString().split('T')[0];
        filteredInvoices = invoices.filter(
          (inv) =>
            new Date(inv.createdAt?.seconds * 1000)
              .toISOString()
              .split('T')[0] === today
        );
        break;
      case 'weekly':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        filteredInvoices = invoices.filter(
          (inv) => new Date(inv.createdAt?.seconds * 1000) >= weekAgo
        );
        break;
      case 'monthly':
        const monthAgo = new Date(
          now.getFullYear(),
          now.getMonth() - 1,
          now.getDate()
        );
        filteredInvoices = invoices.filter(
          (inv) => new Date(inv.createdAt?.seconds * 1000) >= monthAgo
        );
        break;
      case 'yearly':
        const yearAgo = new Date(
          now.getFullYear() - 1,
          now.getMonth(),
          now.getDate()
        );
        filteredInvoices = invoices.filter(
          (inv) => new Date(inv.createdAt?.seconds * 1000) >= yearAgo
        );
        break;
    }

    const totalRevenue = filteredInvoices.reduce(
      (sum, inv) => sum + inv.totalAmount,
      0
    );

    const report = {
      period: reportType,
      totalRevenue,
      invoiceCount: filteredInvoices.length,
      averageInvoice:
        filteredInvoices.length > 0
          ? totalRevenue / filteredInvoices.length
          : 0,
      paymentBreakdown: filteredInvoices.reduce(
        (acc: { cash: number; visa: number; cliq: number }, inv) => {
          if (inv.paymentMethod === 'cash') acc.cash += inv.totalAmount;
          if (inv.paymentMethod === 'visa') acc.visa += inv.totalAmount;
          if (inv.paymentMethod === 'cliq') acc.cliq += inv.totalAmount;
          return acc;
        },
        { cash: 0, visa: 0, cliq: 0 }
      ),
    };

    setReportData(report);
  };

  // --- Filtered Data ---
  const filteredProducts = products.filter((product) => {
    if (selectedCategory !== 'all' && product.mainCategory !== selectedCategory)
      return false;
    if (
      searchTerm &&
      !product.name.toLowerCase().includes(searchTerm.toLowerCase())
    )
      return false;
    return true;
  });

  const filteredInvoices = invoices.filter((invoice) => {
    if (
      archiveFilters.startDate &&
      new Date(invoice.createdAt?.seconds * 1000) <
        new Date(archiveFilters.startDate)
    )
      return false;
    if (
      archiveFilters.endDate &&
      new Date(invoice.createdAt?.seconds * 1000) >
        new Date(archiveFilters.endDate)
    )
      return false;
    if (
      archiveFilters.status !== 'all' &&
      invoice.orderStatus !== archiveFilters.status
    )
      return false;
    if (
      archiveFilters.paymentMethod !== 'all' &&
      invoice.paymentMethod !== archiveFilters.paymentMethod
    )
      return false;
    return true;
  });

  // --- Login Screen ---
  if (!isLoggedIn) {
    return (
      <div style={styles.loginContainer}>
        <div style={styles.loginCard}>
          <div style={styles.loginHeader}>
            <h1 style={styles.shopName}>{SHOP_NAME}</h1>
            <p style={styles.shopInfo}>نظام إدارة مغسلة متكامل</p>
          </div>

          <input
            type="text"
            placeholder="اسم المستخدم"
            style={styles.loginInput}
            value={loginUsername}
            onChange={(e) => setLoginUsername(e.target.value)}
          />

          <input
            type="password"
            placeholder="كلمة المرور"
            style={styles.loginInput}
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
          />

          <button style={styles.loginButton} onClick={handleLogin}>
            تسجيل الدخول
          </button>

          <div style={styles.demoInfo}>
            <p style={styles.demoTitle}>بيانات الدخول التجريبية:</p>
            <p style={styles.demoText}>المستخدم: admin</p>
            <p style={styles.demoText}>كلمة المرور: 123456</p>
          </div>
        </div>
      </div>
    );
  }

  // --- Main App ---
  return (
    <div style={styles.appContainer}>
      {/* Top Navigation */}
      <div style={styles.topNav}>
        <div style={styles.navLeft}>
          <h2 style={styles.appTitle}>{SHOP_NAME}</h2>
          <div style={styles.userInfo}>
            <span style={styles.userName}>
              {currentUser?.fullName || currentUser?.username}
            </span>
            <span style={styles.userRole}>
              {currentUser?.role === 'admin' ? '👑 مدير' : '👤 موظف'}
            </span>
          </div>
        </div>

        <div style={styles.navRight}>
          {currentShift && (
            <div style={styles.shiftBadge}>
              <span>💰 شيفت مفتوح</span>
              <span style={styles.shiftNumber}>{currentShift.shiftNumber}</span>
            </div>
          )}

          <button style={styles.logoutButton} onClick={handleLogout}>
            تسجيل الخروج
          </button>
        </div>
      </div>

      {/* Main Navigation */}
      <div style={styles.mainNav}>
        <button
          style={{
            ...styles.navButton,
            ...(currentView === 'pos' ? styles.navButtonActive : {}),
          }}
          onClick={() => setCurrentView('pos')}
        >
          🧺 نقطة البيع
        </button>

        <button
          style={{
            ...styles.navButton,
            ...(currentView === 'crm' ? styles.navButtonActive : {}),
          }}
          onClick={() => setCurrentView('crm')}
        >
          👥 إدارة العملاء
        </button>

        <button
          style={{
            ...styles.navButton,
            ...(currentView === 'reports' ? styles.navButtonActive : {}),
          }}
          onClick={() => setCurrentView('reports')}
        >
          📊 التقارير
        </button>

        <button
          style={{
            ...styles.navButton,
            ...(currentView === 'shifts' ? styles.navButtonActive : {}),
          }}
          onClick={() => setCurrentView('shifts')}
        >
          💰 الشيفتات
        </button>

        <button
          style={{
            ...styles.navButton,
            ...(currentView === 'expenses' ? styles.navButtonActive : {}),
          }}
          onClick={() => setCurrentView('expenses')}
        >
          💸 المصاريف
        </button>

        <button
          style={{
            ...styles.navButton,
            ...(currentView === 'archive' ? styles.navButtonActive : {}),
          }}
          onClick={() => setCurrentView('archive')}
        >
          🗄️ الأرشيف
        </button>

        {hasPermission(USER_ROLES.ADMIN) && (
          <button
            style={{
              ...styles.navButton,
              ...(currentView === 'settings' ? styles.navButtonActive : {}),
            }}
            onClick={() => setCurrentView('settings')}
          >
            ⚙️ الإعدادات
          </button>
        )}
      </div>

      {/* Main Content */}
      <div style={styles.content}>
        {/* POS View */}
        {currentView === 'pos' && (
          <div style={styles.posContainer}>
            {/* Products Section */}
            <div style={styles.productsSection}>
              <div style={styles.sectionHeader}>
                <h3>المنتجات والخدمات</h3>
                <div style={styles.actions}>
                  <button
                    style={styles.actionButton}
                    onClick={() => setShowTailoringModal(true)}
                  >
                    🪡 خياطة
                  </button>
                </div>
              </div>

              <input
                type="text"
                placeholder="🔍 بحث عن منتج..."
                style={styles.searchInput}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              <div style={styles.categories}>
                <button
                  style={{
                    ...styles.categoryButton,
                    ...(selectedCategory === 'all'
                      ? styles.categoryButtonActive
                      : {}),
                  }}
                  onClick={() => setSelectedCategory('all')}
                >
                  جميع المنتجات
                </button>

                {MAIN_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    style={{
                      ...styles.categoryButton,
                      ...(selectedCategory === cat.id
                        ? styles.categoryButtonActive
                        : {}),
                    }}
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    {cat.icon} {cat.name}
                  </button>
                ))}
              </div>

              <div style={styles.productsGrid}>
                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    style={styles.productCard}
                    onClick={() => addToCart(product)}
                  >
                    <div style={styles.productIcon}>
                      {MAIN_CATEGORIES.find(
                        (c) => c.id === product.mainCategory
                      )?.icon || '👕'}
                    </div>
                    <h4 style={styles.productName}>{product.name}</h4>
                    <p style={styles.productPrice}>
                      {product.fullServicePrice} د.أ
                    </p>
                    <div style={styles.servicePrices}>
                      {SERVICE_TYPES.map((service) => (
                        <div key={service.id} style={styles.servicePrice}>
                          {service.name}:{' '}
                          {(
                            product.fullServicePrice * service.priceMultiplier
                          ).toFixed(2)}{' '}
                          د.أ
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cart Section */}
            <div style={styles.cartSection}>
              <div style={styles.cartHeader}>
                <h3>🛒 سلة المشتريات</h3>
                <div style={styles.cartTotal}>
                  الإجمالي: {calculateCartTotal().toFixed(2)} د.أ
                </div>
              </div>

              <div style={styles.clientInfo}>
                <input
                  type="text"
                  placeholder="اسم العميل"
                  style={styles.formInput}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />

                <div style={styles.formRow}>
                  <input
                    type="tel"
                    placeholder="الهاتف"
                    style={styles.formInput}
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                  />
                  <input
                    type="date"
                    style={styles.formInput}
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                  />
                </div>
              </div>

              <div style={styles.cartItems}>
                {cart.length === 0 ? (
                  <div style={styles.emptyCart}>
                    <div style={styles.emptyIcon}>🛒</div>
                    <p>السلة فارغة</p>
                  </div>
                ) : (
                  cart.map((item, index) => (
                    <div key={item.id} style={styles.cartItem}>
                      <div>
                        <div style={styles.itemName}>
                          {item.name} {item.itemNote && `(${item.itemNote})`}
                        </div>
                        <div style={styles.itemDetails}>
                          {item.qty} × {item.price.toFixed(2)} د.أ
                        </div>
                      </div>
                      <div style={styles.itemActions}>
                        <span style={styles.itemTotal}>
                          {item.total.toFixed(2)} د.أ
                        </span>
                        <button
                          style={styles.removeButton}
                          onClick={() =>
                            setCart(cart.filter((_, i) => i !== index))
                          }
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 && (
                <>
                  <div style={styles.paymentSection}>
                    <div style={styles.paymentRow}>
                      <label style={styles.label}>طريقة الدفع:</label>
                      <select
                        style={styles.selectInput}
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method.id} value={method.id}>
                            {method.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={styles.paymentRow}>
                      <label style={styles.label}>حالة الدفع:</label>
                      <select
                        style={styles.selectInput}
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                      >
                        <option value="paid">مدفوع</option>
                        <option value="partial">جزئي</option>
                        <option value="unpaid">غير مدفوع</option>
                      </select>
                    </div>

                    {paymentStatus === 'partial' && (
                      <div style={styles.paymentRow}>
                        <label style={styles.label}>المبلغ المدفوع:</label>
                        <input
                          type="number"
                          style={styles.formInput}
                          value={partialPaymentAmount}
                          onChange={(e) =>
                            setPartialPaymentAmount(e.target.value)
                          }
                          min="0"
                          max={calculateCartTotal()}
                        />
                      </div>
                    )}
                  </div>

                  <div style={styles.summary}>
                    <div style={styles.summaryRow}>
                      <span>الإجمالي:</span>
                      <span>{calculateCartTotal().toFixed(2)} د.أ</span>
                    </div>
                    <div style={styles.summaryRow}>
                      <span>المدفوع:</span>
                      <span style={styles.paidAmount}>
                        {calculatePaidAmount().toFixed(2)} د.أ
                      </span>
                    </div>
                    <div style={styles.summaryRow}>
                      <span>الباقي:</span>
                      <span style={styles.remainingAmount}>
                        {(calculateCartTotal() - calculatePaidAmount()).toFixed(
                          2
                        )}{' '}
                        د.أ
                      </span>
                    </div>
                  </div>

                  <button style={styles.saveButton} onClick={saveInvoice}>
                    💾 حفظ الفاتورة
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* CRM View */}
        {currentView === 'crm' && (
          <div style={styles.crmContainer}>
            <div style={styles.sectionHeader}>
              <h3>👥 إدارة العملاء</h3>
              <button style={styles.addButton} onClick={addCustomer}>
                + عميل جديد
              </button>
            </div>

            <div style={styles.crmGrid}>
              {/* Customer Stats */}
              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <div style={styles.statIcon}>👥</div>
                  <div>
                    <div style={styles.statValue}>{customers.length}</div>
                    <div style={styles.statLabel}>إجمالي العملاء</div>
                  </div>
                </div>

                <div style={styles.statCard}>
                  <div style={styles.statIcon}>💰</div>
                  <div>
                    <div style={styles.statValue}>
                      {customers
                        .reduce((sum, c) => sum + (c.totalSpent || 0), 0)
                        .toFixed(2)}{' '}
                      د.أ
                    </div>
                    <div style={styles.statLabel}>إجمالي المشتريات</div>
                  </div>
                </div>

                <div style={styles.statCard}>
                  <div style={styles.statIcon}>⭐</div>
                  <div>
                    <div style={styles.statValue}>
                      {customers.filter((c) => c.customerType === 'vip').length}
                    </div>
                    <div style={styles.statLabel}>عملاء مميزين</div>
                  </div>
                </div>
              </div>

              {/* Add Customer Form */}
              <div style={styles.formCard}>
                <h4>إضافة عميل جديد</h4>
                <input
                  type="text"
                  placeholder="اسم العميل"
                  style={styles.formInput}
                  value={newCustomer.name}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, name: e.target.value })
                  }
                />
                <input
                  type="tel"
                  placeholder="الهاتف"
                  style={styles.formInput}
                  value={newCustomer.phone}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, phone: e.target.value })
                  }
                />
                <input
                  type="email"
                  placeholder="البريد الإلكتروني (اختياري)"
                  style={styles.formInput}
                  value={newCustomer.email}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, email: e.target.value })
                  }
                />
                <select
                  style={styles.formInput}
                  value={newCustomer.customerType}
                  onChange={(e) =>
                    setNewCustomer({
                      ...newCustomer,
                      customerType: e.target.value as any,
                    })
                  }
                >
                  <option value="regular">عادي</option>
                  <option value="vip">مميز</option>
                  <option value="corporate">شركات</option>
                </select>
                <button style={styles.submitButton} onClick={addCustomer}>
                  إضافة العميل
                </button>
              </div>

              {/* Customers List */}
              <div style={styles.tableCard}>
                <h4>قائمة العملاء</h4>
                <div style={styles.tableContainer}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>الاسم</th>
                        <th style={styles.th}>الهاتف</th>
                        <th style={styles.th}>النوع</th>
                        <th style={styles.th}>المشتريات</th>
                        <th style={styles.th}>الزيارات</th>
                        <th style={styles.th}>الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.slice(0, 10).map((customer) => (
                        <tr key={customer.id}>
                          <td style={styles.td}>{customer.name}</td>
                          <td style={styles.td}>{customer.phone}</td>
                          <td style={styles.td}>
                            <span
                              style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                backgroundColor:
                                  customer.customerType === 'vip'
                                    ? '#fef3c7'
                                    : customer.customerType === 'corporate'
                                    ? '#dbeafe'
                                    : '#f3f4f6',
                                color:
                                  customer.customerType === 'vip'
                                    ? '#92400e'
                                    : customer.customerType === 'corporate'
                                    ? '#1e40af'
                                    : '#374151',
                              }}
                            >
                              {customer.customerType === 'vip'
                                ? 'مميز'
                                : customer.customerType === 'corporate'
                                ? 'شركات'
                                : 'عادي'}
                            </span>
                          </td>
                          <td style={styles.td}>
                            {customer.totalSpent || 0} د.أ
                          </td>
                          <td style={styles.td}>{customer.visitCount || 0}</td>
                          <td style={styles.td}>
                            <button style={styles.smallButton}>عرض</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reports View */}
        {currentView === 'reports' && (
          <div style={styles.reportsContainer}>
            <div style={styles.sectionHeader}>
              <h3>📊 التقارير المالية</h3>
              <div style={styles.reportControls}>
                <select
                  style={styles.selectInput}
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as ReportType)}
                >
                  <option value="daily">تقرير يومي</option>
                  <option value="weekly">تقرير أسبوعي</option>
                  <option value="monthly">تقرير شهري</option>
                  <option value="yearly">تقرير سنوي</option>
                </select>
                <button style={styles.generateButton} onClick={generateReport}>
                  توليد التقرير
                </button>
              </div>
            </div>

            {reportData ? (
              <div style={styles.reportGrid}>
                {/* Summary Cards */}
                <div style={styles.summaryCards}>
                  <div style={styles.reportCard}>
                    <div style={styles.reportCardHeader}>
                      <div style={styles.reportCardIcon}>💰</div>
                      <h4>الإيرادات</h4>
                    </div>
                    <div style={styles.reportCardValue}>
                      {reportData.totalRevenue.toFixed(2)} د.أ
                    </div>
                    <div style={styles.reportCardLabel}>إجمالي المبيعات</div>
                  </div>

                  <div style={styles.reportCard}>
                    <div style={styles.reportCardHeader}>
                      <div style={styles.reportCardIcon}>📋</div>
                      <h4>الفواتير</h4>
                    </div>
                    <div style={styles.reportCardValue}>
                      {reportData.invoiceCount}
                    </div>
                    <div style={styles.reportCardLabel}>
                      متوسط الفاتورة: {reportData.averageInvoice.toFixed(2)} د.أ
                    </div>
                  </div>
                </div>

                {/* Payment Breakdown */}
                <div style={styles.chartCard}>
                  <h4>توزيع طرق الدفع</h4>
                  <div style={styles.paymentBreakdown}>
                    <div style={styles.paymentMethod}>
                      <div style={styles.paymentLabel}>💵 كاش</div>
                      <div style={styles.paymentBar}>
                        <div
                          style={{
                            ...styles.paymentFill,
                            width: `${
                              reportData.totalRevenue > 0
                                ? (reportData.paymentBreakdown.cash /
                                    reportData.totalRevenue) *
                                  100
                                : 0
                            }%`,
                            backgroundColor: '#10b981',
                          }}
                        />
                      </div>
                      <div style={styles.paymentAmount}>
                        {reportData.paymentBreakdown.cash.toFixed(2)} د.أ
                      </div>
                    </div>

                    <div style={styles.paymentMethod}>
                      <div style={styles.paymentLabel}>💳 فيزا</div>
                      <div style={styles.paymentBar}>
                        <div
                          style={{
                            ...styles.paymentFill,
                            width: `${
                              reportData.totalRevenue > 0
                                ? (reportData.paymentBreakdown.visa /
                                    reportData.totalRevenue) *
                                  100
                                : 0
                            }%`,
                            backgroundColor: '#3b82f6',
                          }}
                        />
                      </div>
                      <div style={styles.paymentAmount}>
                        {reportData.paymentBreakdown.visa.toFixed(2)} د.أ
                      </div>
                    </div>

                    <div style={styles.paymentMethod}>
                      <div style={styles.paymentLabel}>📱 كليك</div>
                      <div style={styles.paymentBar}>
                        <div
                          style={{
                            ...styles.paymentFill,
                            width: `${
                              reportData.totalRevenue > 0
                                ? (reportData.paymentBreakdown.cliq /
                                    reportData.totalRevenue) *
                                  100
                                : 0
                            }%`,
                            backgroundColor: '#8b5cf6',
                          }}
                        />
                      </div>
                      <div style={styles.paymentAmount}>
                        {reportData.paymentBreakdown.cliq.toFixed(2)} د.أ
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={styles.emptyState}>
                <div style={styles.emptyIcon}>📊</div>
                <p>اختر نوع التقرير واضغط على "توليد التقرير"</p>
              </div>
            )}
          </div>
        )}

        {/* Shifts View */}
        {currentView === 'shifts' && (
          <div style={styles.shiftsContainer}>
            <div style={styles.sectionHeader}>
              <h3>💰 إدارة الشيفتات</h3>
            </div>

            {!currentShift ? (
              <div style={styles.shiftForm}>
                <h4>فتح شيفت جديد</h4>
                <input
                  type="number"
                  placeholder="نقدية أول المدة"
                  style={styles.formInput}
                  value={startingCash}
                  onChange={(e) => setStartingCash(e.target.value)}
                />
                <button style={styles.openShiftButton} onClick={openShift}>
                  فتح شيفت
                </button>
              </div>
            ) : (
              <div style={styles.currentShift}>
                <div style={styles.shiftHeader}>
                  <div>
                    <h4>الشيفت الحالي</h4>
                    <p style={styles.shiftNumber}>{currentShift.shiftNumber}</p>
                  </div>
                  <button style={styles.closeShiftButton} onClick={closeShift}>
                    إغلاق الشيفت
                  </button>
                </div>

                <div style={styles.shiftStats}>
                  <div style={styles.shiftStat}>
                    <div style={styles.shiftStatLabel}>وقت البدء</div>
                    <div style={styles.shiftStatValue}>
                      {new Date(
                        currentShift.startTime?.seconds * 1000
                      ).toLocaleString('ar-EG')}
                    </div>
                  </div>

                  <div style={styles.shiftStat}>
                    <div style={styles.shiftStatLabel}>نقدية أول المدة</div>
                    <div style={styles.shiftStatValue}>
                      {currentShift.startingCash} د.أ
                    </div>
                  </div>

                  <div style={styles.shiftStat}>
                    <div style={styles.shiftStatLabel}>المبيعات النقدية</div>
                    <div style={styles.shiftStatValue}>
                      {currentShift.totalCash || 0} د.أ
                    </div>
                  </div>

                  <div style={styles.shiftStat}>
                    <div style={styles.shiftStatLabel}>
                      المبيعات الإلكترونية
                    </div>
                    <div style={styles.shiftStatValue}>
                      {(currentShift.totalVisa || 0) +
                        (currentShift.totalCliq || 0)}{' '}
                      د.أ
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Shift History */}
            <div style={styles.shiftHistory}>
              <h4>سجل الشيفتات</h4>
              <div style={styles.tableContainer}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>رقم الشيفت</th>
                      <th style={styles.th}>المستخدم</th>
                      <th style={styles.th}>وقت البدء</th>
                      <th style={styles.th}>وقت الانتهاء</th>
                      <th style={styles.th}>المبيعات</th>
                      <th style={styles.th}>الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shifts.slice(0, 10).map((shift) => (
                      <tr key={shift.id}>
                        <td style={styles.td}>{shift.shiftNumber}</td>
                        <td style={styles.td}>{shift.userName}</td>
                        <td style={styles.td}>
                          {new Date(
                            shift.startTime?.seconds * 1000
                          ).toLocaleString('ar-EG')}
                        </td>
                        <td style={styles.td}>
                          {shift.endTime
                            ? new Date(
                                shift.endTime?.seconds * 1000
                              ).toLocaleString('ar-EG')
                            : '-'}
                        </td>
                        <td style={styles.td}>{shift.totalSales || 0} د.أ</td>
                        <td style={styles.td}>
                          <span
                            style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              backgroundColor:
                                shift.status === 'open' ? '#10b981' : '#6b7280',
                              color: 'white',
                            }}
                          >
                            {shift.status === 'open' ? 'مفتوح' : 'مغلق'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Expenses View */}
        {currentView === 'expenses' && (
          <div style={styles.expensesContainer}>
            <div style={styles.sectionHeader}>
              <h3>💸 إدارة المصاريف</h3>
            </div>

            <div style={styles.expensesGrid}>
              {/* Add Expense Form */}
              <div style={styles.formCard}>
                <h4>إضافة مصروف جديد</h4>
                <input
                  type="text"
                  placeholder="اسم المصروف"
                  style={styles.formInput}
                  value={newExpense.name}
                  onChange={(e) =>
                    setNewExpense({ ...newExpense, name: e.target.value })
                  }
                />

                <input
                  type="number"
                  placeholder="المبلغ"
                  style={styles.formInput}
                  value={newExpense.amount}
                  onChange={(e) =>
                    setNewExpense({ ...newExpense, amount: e.target.value })
                  }
                />

                <select
                  style={styles.formInput}
                  value={newExpense.category}
                  onChange={(e) =>
                    setNewExpense({ ...newExpense, category: e.target.value })
                  }
                >
                  {EXPENSE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>

                <textarea
                  placeholder="وصف (اختياري)"
                  style={styles.textarea}
                  value={newExpense.description}
                  onChange={(e) =>
                    setNewExpense({
                      ...newExpense,
                      description: e.target.value,
                    })
                  }
                  rows={3}
                />

                <select
                  style={styles.formInput}
                  value={newExpense.paymentMethod}
                  onChange={(e) =>
                    setNewExpense({
                      ...newExpense,
                      paymentMethod: e.target.value,
                    })
                  }
                >
                  <option value="cash">💵 كاش</option>
                  <option value="visa">💳 فيزا</option>
                  <option value="cliq">📱 كليك</option>
                </select>

                <button style={styles.submitButton} onClick={addExpense}>
                  إضافة المصروف
                </button>
              </div>

              {/* Expenses List */}
              <div style={styles.tableCard}>
                <h4>سجل المصاريف</h4>
                <div style={styles.tableContainer}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>التاريخ</th>
                        <th style={styles.th}>اسم المصروف</th>
                        <th style={styles.th}>الفئة</th>
                        <th style={styles.th}>المبلغ</th>
                        <th style={styles.th}>طريقة الدفع</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.slice(0, 10).map((expense) => (
                        <tr key={expense.id}>
                          <td style={styles.td}>{expense.date}</td>
                          <td style={styles.td}>
                            <div>
                              <div>{expense.name}</div>
                              {expense.description && (
                                <div style={styles.expenseDescription}>
                                  {expense.description}
                                </div>
                              )}
                            </div>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.categoryBadge}>
                              {expense.category}
                            </span>
                          </td>
                          <td
                            style={{
                              ...styles.td,
                              color: '#ef4444',
                              fontWeight: 'bold',
                            }}
                          >
                            {expense.amount} د.أ
                          </td>
                          <td style={styles.td}>
                            {expense.paymentMethod === 'cash' && '💵 كاش'}
                            {expense.paymentMethod === 'visa' && '💳 فيزا'}
                            {expense.paymentMethod === 'cliq' && '📱 كليك'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Archive View */}
        {currentView === 'archive' && (
          <div style={styles.archiveContainer}>
            <div style={styles.sectionHeader}>
              <h3>🗄️ أرشيف الفواتير</h3>
            </div>

            {/* Filters */}
            <div style={styles.filterCard}>
              <div style={styles.filterRow}>
                <div style={styles.filterGroup}>
                  <label style={styles.filterLabel}>من تاريخ:</label>
                  <input
                    type="date"
                    style={styles.filterInput}
                    value={archiveFilters.startDate}
                    onChange={(e) =>
                      setArchiveFilters({
                        ...archiveFilters,
                        startDate: e.target.value,
                      })
                    }
                  />
                </div>

                <div style={styles.filterGroup}>
                  <label style={styles.filterLabel}>إلى تاريخ:</label>
                  <input
                    type="date"
                    style={styles.filterInput}
                    value={archiveFilters.endDate}
                    onChange={(e) =>
                      setArchiveFilters({
                        ...archiveFilters,
                        endDate: e.target.value,
                      })
                    }
                  />
                </div>

                <div style={styles.filterGroup}>
                  <label style={styles.filterLabel}>الحالة:</label>
                  <select
                    style={styles.filterInput}
                    value={archiveFilters.status}
                    onChange={(e) =>
                      setArchiveFilters({
                        ...archiveFilters,
                        status: e.target.value,
                      })
                    }
                  >
                    <option value="all">جميع الحالات</option>
                    {ORDER_STATUSES.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.filterGroup}>
                  <label style={styles.filterLabel}>طريقة الدفع:</label>
                  <select
                    style={styles.filterInput}
                    value={archiveFilters.paymentMethod}
                    onChange={(e) =>
                      setArchiveFilters({
                        ...archiveFilters,
                        paymentMethod: e.target.value,
                      })
                    }
                  >
                    <option value="all">جميع الطرق</option>
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method.id} value={method.id}>
                        {method.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Invoices Table */}
            <div style={styles.tableCard}>
              <div style={styles.tableContainer}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>رقم الفاتورة</th>
                      <th style={styles.th}>العميل</th>
                      <th style={styles.th}>التاريخ</th>
                      <th style={styles.th}>المبلغ</th>
                      <th style={styles.th}>الحالة</th>
                      <th style={styles.th}>طريقة الدفع</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.slice(0, 20).map((invoice) => (
                      <tr key={invoice.id}>
                        <td style={styles.td}>{invoice.invoiceNumber}</td>
                        <td style={styles.td}>
                          <div>
                            <div>{invoice.clientName}</div>
                            <div style={styles.phoneText}>
                              {invoice.clientPhone}
                            </div>
                          </div>
                        </td>
                        <td style={styles.td}>
                          {new Date(
                            invoice.createdAt?.seconds * 1000
                          ).toLocaleDateString('ar-EG')}
                        </td>
                        <td style={styles.td}>{invoice.totalAmount} د.أ</td>
                        <td style={styles.td}>
                          <span
                            style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              backgroundColor:
                                ORDER_STATUSES.find(
                                  (s) => s.id === invoice.orderStatus
                                )?.color + '20',
                              color: ORDER_STATUSES.find(
                                (s) => s.id === invoice.orderStatus
                              )?.color,
                            }}
                          >
                            {ORDER_STATUSES.find(
                              (s) => s.id === invoice.orderStatus
                            )?.name || invoice.orderStatus}
                          </span>
                        </td>
                        <td style={styles.td}>
                          {PAYMENT_METHODS.find(
                            (m) => m.id === invoice.paymentMethod
                          )?.name || invoice.paymentMethod}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Settings View */}
        {currentView === 'settings' && hasPermission(USER_ROLES.ADMIN) && (
          <div style={styles.settingsContainer}>
            <div style={styles.sectionHeader}>
              <h3>⚙️ الإعدادات</h3>
            </div>

            <div style={styles.settingsGrid}>
              {/* Add Product Form */}
              <div style={styles.formCard}>
                <h4>إضافة منتج جديد</h4>
                <input
                  type="text"
                  placeholder="اسم المنتج"
                  style={styles.formInput}
                  value={newProduct.name}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, name: e.target.value })
                  }
                />

                <select
                  style={styles.formInput}
                  value={newProduct.mainCategory}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      mainCategory: e.target.value,
                    })
                  }
                >
                  {MAIN_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.icon} {category.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="الفئة الفرعية"
                  style={styles.formInput}
                  value={newProduct.subCategory}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      subCategory: e.target.value,
                    })
                  }
                />

                <input
                  type="number"
                  placeholder="سعر الخدمة الكاملة"
                  style={styles.formInput}
                  value={newProduct.fullServicePrice}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      fullServicePrice: e.target.value,
                    })
                  }
                />

                <textarea
                  placeholder="وصف المنتج (اختياري)"
                  style={styles.textarea}
                  value={newProduct.description}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      description: e.target.value,
                    })
                  }
                  rows={3}
                />

                <button style={styles.submitButton} onClick={addProduct}>
                  إضافة المنتج
                </button>
              </div>

              {/* Products List */}
              <div style={styles.tableCard}>
                <h4>قائمة المنتجات ({products.length})</h4>
                <div style={styles.tableContainer}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>المنتج</th>
                        <th style={styles.th}>الفئة</th>
                        <th style={styles.th}>السعر</th>
                        <th style={styles.th}>الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((product) => (
                        <tr key={product.id}>
                          <td style={styles.td}>
                            <div style={styles.productRow}>
                              <div style={styles.productIconSmall}>
                                {MAIN_CATEGORIES.find(
                                  (c) => c.id === product.mainCategory
                                )?.icon || '👕'}
                              </div>
                              <div>
                                <div>{product.name}</div>
                                {product.description && (
                                  <div style={styles.productDescription}>
                                    {product.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={styles.td}>
                            <div>
                              {
                                MAIN_CATEGORIES.find(
                                  (c) => c.id === product.mainCategory
                                )?.name
                              }
                            </div>
                            <div style={styles.subCategory}>
                              {product.subCategory}
                            </div>
                          </td>
                          <td
                            style={{
                              ...styles.td,
                              fontWeight: 'bold',
                              color: '#1e40af',
                            }}
                          >
                            {product.fullServicePrice} د.أ
                          </td>
                          <td style={styles.td}>
                            <button
                              style={styles.smallButton}
                              onClick={async () => {
                                const newPrice = prompt(
                                  'السعر الجديد:',
                                  product.fullServicePrice.toString()
                                );
                                if (
                                  newPrice &&
                                  !isNaN(Number(newPrice)) &&
                                  Number(newPrice) > 0
                                ) {
                                  try {
                                    await updateDoc(
                                      doc(db, 'products', product.id),
                                      {
                                        fullServicePrice: Number(newPrice),
                                      }
                                    );
                                    alert('تم تحديث السعر');
                                  } catch (error) {
                                    console.error(
                                      'Error updating price:',
                                      error
                                    );
                                    alert('حدث خطأ في تحديث السعر');
                                  }
                                }
                              }}
                            >
                              تعديل
                            </button>
                            <button
                              style={{
                                ...styles.smallButton,
                                backgroundColor: '#ef4444',
                              }}
                              onClick={async () => {
                                if (
                                  window.confirm(
                                    'هل أنت متأكد من حذف هذا المنتج؟'
                                  )
                                ) {
                                  try {
                                    await deleteDoc(
                                      doc(db, 'products', product.id)
                                    );
                                    alert('تم حذف المنتج');
                                  } catch (error) {
                                    console.error(
                                      'Error deleting product:',
                                      error
                                    );
                                    alert('حدث خطأ في حذف المنتج');
                                  }
                                }
                              }}
                            >
                              حذف
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tailoring Modal */}
      {showTailoringModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h3>🪡 إضافة خدمة خياطة</h3>
              <button
                style={styles.modalClose}
                onClick={() => setShowTailoringModal(false)}
              >
                ×
              </button>
            </div>

            <textarea
              placeholder="تفاصيل العمل (مثلاً: تضييق خصر، تركيب سحاب...)"
              style={styles.textarea}
              value={tailoringDetails}
              onChange={(e) => setTailoringDetails(e.target.value)}
              rows={3}
            />

            <input
              type="number"
              placeholder="السعر (د.أ)"
              style={styles.formInput}
              value={tailoringPrice}
              onChange={(e) => setTailoringPrice(e.target.value)}
              min="0"
              step="0.01"
            />

            <button style={styles.submitButton} onClick={addTailoringToCart}>
              إضافة للسلة
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Styles ---
const styles = {
  // Login
  loginContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: '20px',
  } as React.CSSProperties,
  loginCard: {
    background: 'white',
    padding: '40px',
    borderRadius: '20px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
    width: '100%',
    maxWidth: '400px',
  } as React.CSSProperties,
  loginHeader: {
    textAlign: 'center' as const,
    marginBottom: '30px',
  } as React.CSSProperties,
  shopName: {
    color: '#4f46e5',
    margin: '0 0 5px 0',
    fontSize: '28px',
  } as React.CSSProperties,
  shopInfo: {
    color: '#6b7280',
    margin: '0',
    fontSize: '16px',
  } as React.CSSProperties,
  loginInput: {
    width: '100%',
    padding: '15px',
    marginBottom: '20px',
    border: '2px solid #e5e7eb',
    borderRadius: '10px',
    fontSize: '16px',
    transition: 'all 0.3s ease',
  } as React.CSSProperties,
  loginButton: {
    width: '100%',
    padding: '15px',
    background: 'linear-gradient(135deg, #4f46e5, #3730a3)',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
  } as React.CSSProperties,
  demoInfo: {
    marginTop: '30px',
    padding: '20px',
    background: '#f9fafb',
    borderRadius: '10px',
    fontSize: '14px',
  } as React.CSSProperties,
  demoTitle: {
    marginTop: '0',
    color: '#374151',
    marginBottom: '15px',
    fontWeight: 'bold',
  } as React.CSSProperties,
  demoText: {
    margin: '5px 0',
    color: '#6b7280',
  } as React.CSSProperties,

  // App Container
  appContainer: {
    minHeight: '100vh',
    background: '#f8fafc',
  } as React.CSSProperties,

  // Top Navigation
  topNav: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: 'white',
    padding: '15px 20px',
    borderRadius: '12px',
    margin: '20px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  navLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  } as React.CSSProperties,
  appTitle: {
    color: '#1e293b',
    margin: '0',
  } as React.CSSProperties,
  userInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  } as React.CSSProperties,
  userName: {
    fontWeight: '600',
    fontSize: '16px',
    color: '#1e293b',
  } as React.CSSProperties,
  userRole: {
    fontSize: '12px',
    color: '#6b7280',
    padding: '2px 8px',
    background: '#e0e7ff',
    borderRadius: '12px',
  } as React.CSSProperties,
  navRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
  } as React.CSSProperties,
  shiftBadge: {
    display: 'flex',
    alignItems: 'center',
    background: '#10b981',
    color: 'white',
    padding: '8px 12px',
    borderRadius: '8px',
    fontSize: '14px',
    gap: '8px',
  } as React.CSSProperties,
  shiftNumber: {
    fontWeight: 'bold',
  } as React.CSSProperties,
  logoutButton: {
    background: '#fee2e2',
    color: '#ef4444',
    border: 'none',
    padding: '8px 16px',
    borderRadius: '8px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
  } as React.CSSProperties,

  // Main Navigation
  mainNav: {
    display: 'flex',
    background: 'white',
    borderRadius: '12px',
    padding: '8px',
    margin: '0 20px 24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
    overflowX: 'auto' as const,
    flexWrap: 'wrap' as const,
  } as React.CSSProperties,
  navButton: {
    border: 'none',
    background: 'transparent',
    padding: '12px 20px',
    borderRadius: '8px',
    fontWeight: '600',
    color: '#6b7280',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    whiteSpace: 'nowrap' as const,
    margin: '2px',
  } as React.CSSProperties,
  navButtonActive: {
    background: '#4f46e5',
    color: 'white',
    boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)',
  } as React.CSSProperties,

  // Content
  content: {
    padding: '0 20px 20px',
  } as React.CSSProperties,

  // POS Container
  posContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 400px',
    gap: '20px',
    height: 'calc(100vh - 180px)',
  } as React.CSSProperties,

  // Products Section
  productsSection: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
    overflowY: 'auto' as const,
  } as React.CSSProperties,
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  } as React.CSSProperties,
  actions: {
    display: 'flex',
    gap: '10px',
  } as React.CSSProperties,
  actionButton: {
    background: '#8b5cf6',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
  } as React.CSSProperties,
  searchInput: {
    width: '100%',
    padding: '12px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
  } as React.CSSProperties,
  categories: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '10px',
    marginBottom: '20px',
  } as React.CSSProperties,
  categoryButton: {
    padding: '10px 20px',
    border: '2px solid #e2e8f0',
    background: '#f8fafc',
    borderRadius: '8px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontWeight: '600',
  } as React.CSSProperties,
  categoryButtonActive: {
    background: '#4f46e5',
    color: 'white',
    borderColor: '#4f46e5',
  } as React.CSSProperties,
  productsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    gap: '16px',
    maxHeight: '500px',
    overflowY: 'auto' as const,
    padding: '8px',
  } as React.CSSProperties,
  productCard: {
    background: 'white',
    border: '2px solid #e2e8f0',
    padding: '16px',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    textAlign: 'center' as const,
  } as React.CSSProperties,
  productIcon: {
    fontSize: '32px',
    marginBottom: '10px',
  } as React.CSSProperties,
  productName: {
    fontWeight: '700',
    color: '#1e293b',
    margin: '10px 0',
    fontSize: '14px',
  } as React.CSSProperties,
  productPrice: {
    fontWeight: 'bold',
    color: '#4f46e5',
    fontSize: '18px',
    margin: '5px 0',
  } as React.CSSProperties,
  servicePrices: {
    fontSize: '12px',
    color: '#6b7280',
    marginTop: '5px',
  } as React.CSSProperties,
  servicePrice: {
    margin: '2px 0',
  } as React.CSSProperties,

  // Cart Section
  cartSection: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
    display: 'flex',
    flexDirection: 'column' as const,
  } as React.CSSProperties,
  cartHeader: {
    marginBottom: '20px',
    paddingBottom: '16px',
    borderBottom: '2px solid #e5e7eb',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  } as React.CSSProperties,
  cartTotal: {
    fontWeight: 'bold',
    fontSize: '18px',
    color: '#4f46e5',
  } as React.CSSProperties,
  clientInfo: {
    background: '#f8fafc',
    padding: '16px',
    borderRadius: '8px',
    marginBottom: '16px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  formInput: {
    width: '100%',
    padding: '12px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '16px',
  } as React.CSSProperties,
  formRow: {
    display: 'flex',
    gap: '10px',
  } as React.CSSProperties,
  cartItems: {
    flex: 1,
    overflowY: 'auto' as const,
    marginBottom: '20px',
    maxHeight: '300px',
  } as React.CSSProperties,
  emptyCart: {
    textAlign: 'center' as const,
    padding: '40px 20px',
    color: '#6b7280',
  } as React.CSSProperties,
  emptyIcon: {
    fontSize: '48px',
    marginBottom: '16px',
  } as React.CSSProperties,
  cartItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px',
    background: '#f8fafc',
    borderRadius: '8px',
    marginBottom: '10px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  itemName: {
    fontWeight: 'bold',
    marginBottom: '4px',
  } as React.CSSProperties,
  itemDetails: {
    fontSize: '12px',
    color: '#6b7280',
  } as React.CSSProperties,
  itemActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  } as React.CSSProperties,
  itemTotal: {
    fontWeight: 'bold',
  } as React.CSSProperties,
  removeButton: {
    background: '#ef4444',
    color: 'white',
    border: 'none',
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    cursor: 'pointer',
  } as React.CSSProperties,
  paymentSection: {
    marginBottom: '20px',
  } as React.CSSProperties,
  paymentRow: {
    marginBottom: '16px',
  } as React.CSSProperties,
  label: {
    display: 'block',
    marginBottom: '8px',
    fontWeight: 'bold',
  } as React.CSSProperties,
  selectInput: {
    width: '100%',
    padding: '12px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
  } as React.CSSProperties,
  summary: {
    background: '#f8fafc',
    padding: '16px',
    borderRadius: '8px',
    marginBottom: '20px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  summaryRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  } as React.CSSProperties,
  paidAmount: {
    color: '#10b981',
    fontWeight: 'bold',
  } as React.CSSProperties,
  remainingAmount: {
    color: '#ef4444',
    fontWeight: 'bold',
  } as React.CSSProperties,
  saveButton: {
    background: 'linear-gradient(135deg, #4f46e5, #3730a3)',
    color: 'white',
    border: 'none',
    padding: '14px 28px',
    borderRadius: '8px',
    fontWeight: '600',
    cursor: 'pointer',
    width: '100%',
    fontSize: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    transition: 'all 0.3s ease',
  } as React.CSSProperties,

  // CRM Container
  crmContainer: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  crmGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '24px',
  } as React.CSSProperties,
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
    marginBottom: '24px',
  } as React.CSSProperties,
  statCard: {
    background: '#f8fafc',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  } as React.CSSProperties,
  statIcon: {
    fontSize: '32px',
  } as React.CSSProperties,
  statValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#1e293b',
  } as React.CSSProperties,
  statLabel: {
    fontSize: '14px',
    color: '#6b7280',
    marginTop: '4px',
  } as React.CSSProperties,
  formCard: {
    background: '#f8fafc',
    padding: '24px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  tableCard: {
    background: '#f8fafc',
    padding: '24px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  tableContainer: {
    overflowX: 'auto' as const,
  } as React.CSSProperties,
  table: {
    width: '100%',
    textAlign: 'right' as const,
    borderCollapse: 'collapse' as const,
  } as React.CSSProperties,
  th: {
    padding: '12px',
    background: '#f3f4f6',
    fontWeight: '600',
    color: '#374151',
    borderBottom: '1px solid #e5e7eb',
    textAlign: 'right' as const,
  } as React.CSSProperties,
  td: {
    padding: '12px',
    borderBottom: '1px solid #e5e7eb',
    textAlign: 'right' as const,
  } as React.CSSProperties,
  addButton: {
    background: '#3b82f6',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
  } as React.CSSProperties,
  submitButton: {
    background: '#10b981',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
    width: '100%',
  } as React.CSSProperties,
  smallButton: {
    background: '#6b7280',
    color: 'white',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
    marginLeft: '4px',
  } as React.CSSProperties,

  // Reports Container
  reportsContainer: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  reportControls: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
  } as React.CSSProperties,
  generateButton: {
    background: '#10b981',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
  } as React.CSSProperties,
  reportGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '24px',
    marginTop: '24px',
  } as React.CSSProperties,
  summaryCards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '16px',
  } as React.CSSProperties,
  reportCard: {
    background: '#f8fafc',
    padding: '24px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  reportCardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
  } as React.CSSProperties,
  reportCardIcon: {
    fontSize: '24px',
  } as React.CSSProperties,
  reportCardValue: {
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: '8px',
  } as React.CSSProperties,
  reportCardLabel: {
    fontSize: '14px',
    color: '#6b7280',
  } as React.CSSProperties,
  chartCard: {
    background: '#f8fafc',
    padding: '24px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  paymentBreakdown: {
    marginTop: '20px',
  } as React.CSSProperties,
  paymentMethod: {
    marginBottom: '16px',
  } as React.CSSProperties,
  paymentLabel: {
    marginBottom: '8px',
    fontWeight: '600',
  } as React.CSSProperties,
  paymentBar: {
    height: '8px',
    background: '#e5e7eb',
    borderRadius: '4px',
    overflow: 'hidden',
    marginBottom: '8px',
  } as React.CSSProperties,
  paymentFill: {
    height: '100%',
    borderRadius: '4px',
  } as React.CSSProperties,
  paymentAmount: {
    fontSize: '14px',
    color: '#6b7280',
  } as React.CSSProperties,
  emptyState: {
    textAlign: 'center' as const,
    padding: '60px 20px',
    color: '#6b7280',
  } as React.CSSProperties,

  // Shifts Container
  shiftsContainer: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  shiftForm: {
    background: '#f8fafc',
    padding: '24px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
    maxWidth: '400px',
    margin: '0 auto',
  } as React.CSSProperties,
  openShiftButton: {
    background: '#10b981',
    color: 'white',
    border: 'none',
    padding: '12px 24px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
    width: '100%',
  } as React.CSSProperties,
  currentShift: {
    background: '#f8fafc',
    padding: '24px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
    marginBottom: '24px',
  } as React.CSSProperties,
  shiftHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  } as React.CSSProperties,
  closeShiftButton: {
    background: '#ef4444',
    color: 'white',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: '600',
  } as React.CSSProperties,
  shiftStats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px',
  } as React.CSSProperties,
  shiftStat: {
    background: 'white',
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  shiftStatLabel: {
    fontSize: '14px',
    color: '#6b7280',
    marginBottom: '8px',
  } as React.CSSProperties,
  shiftStatValue: {
    fontSize: '18px',
    fontWeight: 'bold',
    color: '#1e293b',
  } as React.CSSProperties,
  shiftHistory: {
    marginTop: '24px',
  } as React.CSSProperties,

  // Expenses Container
  expensesContainer: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  expensesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '24px',
  } as React.CSSProperties,
  textarea: {
    width: '100%',
    padding: '12px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '16px',
    fontFamily: 'inherit',
  } as React.CSSProperties,
  categoryBadge: {
    padding: '4px 8px',
    background: '#e0e7ff',
    color: '#3730a3',
    borderRadius: '4px',
    fontSize: '12px',
  } as React.CSSProperties,
  expenseDescription: {
    fontSize: '12px',
    color: '#6b7280',
    marginTop: '4px',
  } as React.CSSProperties,

  // Archive Container
  archiveContainer: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  filterCard: {
    background: '#f8fafc',
    padding: '20px',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
    marginBottom: '24px',
  } as React.CSSProperties,
  filterRow: {
    display: 'flex',
    gap: '16px',
    flexWrap: 'wrap' as const,
  } as React.CSSProperties,
  filterGroup: {
    flex: 1,
    minWidth: '200px',
  } as React.CSSProperties,
  filterLabel: {
    display: 'block',
    marginBottom: '8px',
    fontWeight: '600',
    color: '#374151',
  } as React.CSSProperties,
  filterInput: {
    width: '100%',
    padding: '10px 12px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
  } as React.CSSProperties,
  phoneText: {
    fontSize: '12px',
    color: '#6b7280',
    marginTop: '4px',
  } as React.CSSProperties,

  // Settings Container
  settingsContainer: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e5e7eb',
  } as React.CSSProperties,
  settingsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '24px',
  } as React.CSSProperties,
  productRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  } as React.CSSProperties,
  productIconSmall: {
    fontSize: '20px',
  } as React.CSSProperties,
  productDescription: {
    fontSize: '12px',
    color: '#6b7280',
    marginTop: '4px',
  } as React.CSSProperties,
  subCategory: {
    fontSize: '12px',
    color: '#6b7280',
    marginTop: '4px',
  } as React.CSSProperties,

  // Modal
  modalOverlay: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  } as React.CSSProperties,
  modalContent: {
    background: 'white',
    borderRadius: '12px',
    padding: '24px',
    width: '320px',
    animation: 'slideUp 0.3s ease',
  } as React.CSSProperties,
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  } as React.CSSProperties,
  modalClose: {
    background: 'none',
    border: 'none',
    fontSize: '20px',
    cursor: 'pointer',
    color: '#6b7280',
  } as React.CSSProperties,
};

export default App;
