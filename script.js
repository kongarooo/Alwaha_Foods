/* =====================================================
   الواحة فود — مع Supabase Integration
   ===================================================== */

(() => {
  'use strict';

  // === تكوين Supabase ===
  const supabaseUrl = 'https://uflvemywpqzjsbeellon.supabase.co';
  const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmbHZlbXl3cHF6anNiZWVsbG9uIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM1ODUyNjksImV4cCI6MjA3OTE2MTI2OX0.UCpSdIjrn-Xdn1V8K4bdIEvuYH4yOAF3LumLW9zh3tc';
  
  const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
  let supabaseConnected = false;

  /* -------------------------
     Helpers & LocalStorage
     ------------------------- */
  const $ = id => document.getElementById(id);
  const q = sel => document.querySelector(sel);
  const qa = sel => Array.from(document.querySelectorAll(sel));

  const LS_KEYS = {
    sections: 'waha_v3_sections',
    products: 'waha_v3_products',
    cart: 'waha_v3_cart',
    theme: 'waha_v3_theme',
    dark: 'waha_v3_dark',
    logo: 'waha_v3_logo',
    customIcons: 'waha_v3_custom_icons',
    orders: 'waha_v3_orders'
  };

  function save(key, val) { 
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      console.error('فشل في حفظ البيانات:', e);
      return false;
    }
  }

  function load(key, fallback) { 
    try { 
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : fallback;
    } catch(e) { 
      console.warn('خطأ في تحميل البيانات، استخدام القيم الافتراضية:', e);
      return fallback; 
    } 
  }

  function uid(prefix = 'id') { 
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 9000)}`; 
  }

  const toastEl = $('toast');
  let toastTimer = null;
  
  function showToast(msg, ms = 3000) {
    if (!toastEl) { 
      console.log(msg); 
      return; 
    }
    
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, ms);
  }

  function playSound(soundType) {
    try {
      const soundEl = soundType === 'add' ? $('soundAdd') : $('soundDelete');
      if (soundEl && soundEl.play) {
        soundEl.currentTime = 0;
        soundEl.play().catch(e => console.log('لا يمكن تشغيل الصوت:', e));
      }
    } catch (e) {
      console.log('خطأ في تشغيل الصوت:', e);
    }
  }

  /* -------------------------
     Supabase Functions
     ------------------------- */
  async function initializeSupabase() {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .limit(1);
        
      if (error) throw error;
      
      supabaseConnected = true;
      updateSyncStatus('✅ متصل بقاعدة البيانات', '#28a745');
      return true;
    } catch (error) {
      console.error('❌ فشل الاتصال بـ Supabase:', error);
      updateSyncStatus('❌ غير متصل - تأكد من اتصال الإنترنت', '#dc3545');
      return false;
    }
  }

  async function loadProductsFromSupabase() {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error loading products:', error);
      return [];
    }
  }

  async function addProductToSupabase(product) {
    try {
      const { data, error } = await supabase
        .from('products')
        .insert([{
          name: product.name,
          price: product.price,
          section: product.section,
          image_url: product.image,
          sold: product.sold || 0
        }])
        .select();
        
      if (error) throw error;
      return data[0];
    } catch (error) {
      console.error('Error adding product:', error);
      return null;
    }
  }

  async function updateProductInSupabase(productId, updates) {
    try {
      const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', productId)
        .select();
        
      if (error) throw error;
      return data[0];
    } catch (error) {
      console.error('Error updating product:', error);
      return null;
    }
  }

  async function deleteProductFromSupabase(productId) {
    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);
        
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error deleting product:', error);
      return false;
    }
  }

  async function saveOrderToSupabase(order) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .insert([{
          customer_name: order.customerName,
          customer_phone: order.customerPhone,
          items: order.items,
          total: order.total,
          status: 'pending'
        }])
        .select();
        
      if (error) throw error;
      return data[0];
    } catch (error) {
      console.error('Error saving order:', error);
      return null;
    }
  }

  async function syncProductsToSupabase() {
    if (!supabaseConnected) {
      showToast('❌ غير متصل بقاعدة البيانات');
      return false;
    }

    try {
      // حذف جميع المنتجات الحالية
      const { error: deleteError } = await supabase
        .from('products')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // حذف كل شيء
      
      if (deleteError) throw deleteError;

      // إضافة المنتجات الجديدة
      for (const product of state.products) {
        const { error } = await supabase
          .from('products')
          .insert([{
            name: product.name,
            price: product.price,
            section: product.section,
            image_url: product.image,
            sold: product.sold || 0
          }]);
        
        if (error) throw error;
      }

      showToast('✅ تم مزامنة المنتجات إلى السحابة');
      return true;
    } catch (error) {
      console.error('Error syncing products:', error);
      showToast('❌ فشل في مزامنة المنتجات');
      return false;
    }
  }

  function updateSyncStatus(message, color = '#dc3545') {
    const statusElement = $('syncStatus');
    const connectionStatus = $('connectionStatus');
    
    if (statusElement) {
      statusElement.innerHTML = `حالة الاتصال: <span style="color: ${color};">${message}</span>`;
    }
    
    if (connectionStatus) {
      connectionStatus.value = message;
    }
  }

  /* -------------------------
     Icons Library
     ------------------------- */
  const ICONS_LIBRARY = [
    "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇", "🍓", "🫐", "🍈",
    "🍒", "🍑", "🥭", "🍍", "🥥", "🥝", "🍅", "🍆", "🥑", "🥦",
    "🥬", "🥒", "🌶", "🫑", "🌽", "🥕", "🫒", "🧄", "🧅", "🥔",
    "🍠", "🥐", "🥯", "🍞", "🥖", "🥨", "🧀", "🥚", "🍳", "🧈",
    "🥞", "🧇", "🥓", "🥩", "🍗", "🍖", "🦴", "🌭", "🍔", "🍟",
    "🍕", "🫓", "🥪", "🥙", "🧆", "🌮", "🌯", "🫔", "🥗", "🥘",
    "🫕", "🥫", "🍝", "🍜", "🍲", "🍛", "🍣", "🍱", "🥟", "🦪",
    "🍤", "🍙", "🍚", "🍘", "🍥", "🥠", "🥮", "🍢", "🍡", "🍧",
    "🍨", "🍦", "🥧", "🧁", "🍰", "🎂", "🍮", "🍭", "🍬", "🍫",
    "🍿", "🍩", "🍪", "🌰", "🥜", "🫘", "🍯", "🥛", "🍼", "🫗",
    "☕", "🍵", "🧃", "🥤", "🧋", "🫙", "🍶", "🍺", "🍻", "🥂",
    "🍷", "🥃", "🍸", "🍹", "🧉", "🍾", "🧊", "🥄", "🍴", "🍽",
    "🥣", "🥡", "🥢", "🧂", "🛒", "📦", "💰", "⭐", ❤️", "🔥"
  ];

  /* -------------------------
     Password Management
     ------------------------- */
  let ADMIN_PASS = '102030';

  function changeAdminPassword(currentPass, newPass, confirmPass) {
    if (currentPass !== ADMIN_PASS) {
      return 'كلمة المرور الحالية غير صحيحة';
    }
    
    if (newPass.length < 4) {
      return 'كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل';
    }
    
    if (newPass !== confirmPass) {
      return 'كلمات المرور غير متطابقة';
    }
    
    ADMIN_PASS = newPass;
    return null;
  }

  /* -------------------------
     DOM references
     ------------------------- */
  const elements = {
    bannerTrack: $('metro'),
    searchInput: $('searchInput'),
    sectionList: $('sectionList'),
    productGrid: $('productGrid'),
    cartSidebar: $('cartSidebar'),
    cartItemsEl: $('cartItems'),
    cartTotalEl: $('cartTotal'),
    cartCountBadge: $('cartCount'),
    clearCartBtn: $('clearCartBtn'),
    closeCartBtn: $('closeCart'),
    checkoutBtn: $('checkoutBtn'),
    cartWhatsappBtn: $('cartWhatsappBtn'),
    passwordModal: $('passwordModal'),
    adminPassword: $('adminPassword'),
    passwordSubmit: $('passwordSubmit'),
    passwordCancel: $('passwordCancel'),
    settingsModal: $('settingsModal'),
    closeSettings: $('closeSettings'),
    editProductModal: $('editProductModal'),
    editName: $('editName'),
    editPrice: $('editPrice'),
    editSection: $('editSection'),
    editImage: $('editImage'),
    editPreview: $('editPreview'),
    saveEditBtn: $('saveEditBtn'),
    cancelEditBtn: $('cancelEditBtn'),
    checkoutModal: $('checkoutModal'),
    checkoutSummary: $('checkoutSummary'),
    checkoutName: $('checkoutName'),
    checkoutPhone: $('checkoutPhone'),
    confirmCheckout: $('confirmCheckout'),
    cancelCheckout: $('cancelCheckout'),
    iconsModal: $('iconsModal'),
    iconsSearch: $('iconsSearch'),
    iconsGrid: $('iconsGrid'),
    closeIconsModal: $('closeIconsModal'),
    addProductBtn: $('addProductBtn'),
    deleteAllProductsBtn: $('deleteAllProducts'),
    adminProducts: $('adminProducts'),
    newSectionName: $('newSectionName'),
    newSectionIcon: $('newSectionIcon'),
    addSectionBtn: $('addSectionBtn'),
    adminSections: $('adminSections'),
    openIconsModal: $('openIconsModal'),
    mainColor: $('mainColor'),
    bgColor: $('bgColor'),
    textColor: $('textColor'),
    applyTheme: $('applyTheme'),
    resetTheme: $('resetTheme'),
    logoPreview: $('logoPreview'),
    logoUpload: $('logoUpload'),
    uploadLogoBtn: $('uploadLogoBtn'),
    logoUrl: $('logoUrl'),
    applyLogoUrl: $('applyLogoUrl'),
    resetLogo: $('resetLogo'),
    iconUpload: $('iconUpload'),
    uploadIconBtn: $('uploadIconBtn'),
    customIconsGrid: $('customIconsGrid'),
    iconUploadModal: $('iconUploadModal'),
    uploadIconModalBtn: $('uploadIconModalBtn'),
    currentPassword: $('currentPassword'),
    newPassword: $('newPassword'),
    confirmPassword: $('confirmPassword'),
    changePasswordBtn: $('changePasswordBtn'),
    zoomIn: $('zoomIn'),
    zoomOut: $('zoomOut'),
    zoomLevelEl: $('zoomLevel'),
    themeToggle: $('themeToggle'),
    siteLogo: $('siteLogo'),
    cartBtn: $('cartBtn'),
    settingsBtn: $('settingsBtn'),
    adminControls: $('adminControls'),
    toggleAdminView: $('toggleAdminView'),
    adminProductControls: $('adminProductControls'),
    addProductMain: $('addProductMain'),
    deleteAllProductsMain: $('deleteAllProductsMain'),
    testConnection: $('testConnection'),
    syncFromCloud: $('syncFromCloud'),
    syncToCloud: $('syncToCloud'),
    clearLocalData: $('clearLocalData'),
    syncStatus: $('syncStatus'),
    connectionStatus: $('connectionStatus'),
    supabaseUrl: $('supabaseUrl')
  };

  /* -------------------------
     App state
     ------------------------- */
  let adminMode = false;
  
  let state = {
    sections: load(LS_KEYS.sections, [
      { name: "الشيكولاتة", icon: "🍫" },
      { name: "أرز بسمتي", icon: "🍚" },
      { name: "شوفان", icon: "🥣" },
      { name: "صوص حلويات", icon: "🍯" },
      { name: "صوص الطعام", icon: "🥫" },
      { name: "كرسبي وبقسماط", icon: "🍗" },
      { name: "زيت الزيتون", icon: "🫒" }
    ]),
    products: load(LS_KEYS.products, [
      {
        id: uid('p'),
        name: "شوفان لينو جبه كامله",
        price: 60,
        section: "شوفان", 
        image: "https://i.postimg.cc/4x2p9kFz/oats.jpg",
        sold: 2
      },
      {
        id: uid('p'),
        name: "رز هندي استار",
        price: 90, 
        section: "أرز بسمتي",
        image: "https://i.postimg.cc/9Fv9V2yJ/indian-rice.jpg",
        sold: 5
      },
      {
        id: uid('p'),
        name: "زبدة فول كريمي",
        price: 65,
        section: "الشيكولاتة",
        image: "https://i.postimg.cc/8kKfYj3b/peanut.jpg", 
        sold: 1
      }
    ]),
    cart: load(LS_KEYS.cart, []),
    theme: load(LS_KEYS.theme, { main: '#ffb300', bg: '#fafafa', text: '#222' }),
    darkMode: localStorage.getItem(LS_KEYS.dark) === 'true',
    zoom: 1,
    editingProductId: null,
    logo: load(LS_KEYS.logo, 'https://i.postimg.cc/bwGLgnwv/1743204323947.jpg'),
    customIcons: load(LS_KEYS.customIcons, []),
    orders: load(LS_KEYS.orders, [])
  };

  /* -------------------------
     Save utility
     ------------------------- */
  function saveAll() {
    const success = 
      save(LS_KEYS.sections, state.sections) &&
      save(LS_KEYS.products, state.products) &&
      save(LS_KEYS.cart, state.cart) &&
      save(LS_KEYS.theme, state.theme) &&
      save(LS_KEYS.logo, state.logo) &&
      save(LS_KEYS.customIcons, state.customIcons) &&
      save(LS_KEYS.orders, state.orders);
    
    localStorage.setItem(LS_KEYS.dark, state.darkMode ? 'true' : 'false');
    return success;
  }

  /* -------------------------
     Apply theme/dark/zoom/logo
     ------------------------- */
  function applyThemeToUI() {
    const root = document.documentElement;
    root.style.setProperty('--main-color', state.theme.main);
    root.style.setProperty('--bg-color', state.theme.bg);
    root.style.setProperty('--text-color', state.theme.text);
    
    document.body.style.background = state.theme.bg;
    document.body.style.color = state.theme.text;
    
    if (elements.mainColor) elements.mainColor.value = state.theme.main;
    if (elements.bgColor) elements.bgColor.value = state.theme.bg;
    if (elements.textColor) elements.textColor.value = state.theme.text;
  }

  function applyDark() {
    document.body.classList.toggle('dark', state.darkMode);
  }

  function applyZoom() {
    document.body.style.transform = `scale(${state.zoom})`;
    document.body.style.transformOrigin = 'top right';
    if (elements.zoomLevelEl) {
      elements.zoomLevelEl.textContent = Math.round(state.zoom * 100) + '%';
    }
  }

  function updateLogoPreview() {
    const logoPreview = $('#logoPreview');
    const siteLogo = $('#siteLogo');
    
    if (logoPreview) {
      logoPreview.src = state.logo;
    }
    
    if (siteLogo) {
      siteLogo.src = state.logo;
    }
  }

  function changeLogo(newLogoUrl) {
    if (!newLogoUrl) return;
    
    state.logo = newLogoUrl;
    save(LS_KEYS.logo, state.logo);
    updateLogoPreview();
    showToast('✅ تم تغيير الشعار بنجاح');
  }

  function resetLogo() {
    const defaultLogo = 'https://i.postimg.cc/bwGLgnwv/1743204323947.jpg';
    state.logo = defaultLogo;
    save(LS_KEYS.logo, state.logo);
    updateLogoPreview();
    showToast('🔄 تم استعادة الشعار الأصلي');
  }

  /* -------------------------
     Custom Icons Management
     ------------------------- */
  function uploadCustomIcon(file, source = 'settings') {
    if (!file) {
      showToast('اختر صورة أولاً');
      return;
    }
    
    if (!file.type.startsWith('image/')) {
      showToast('الرجاء اختيار ملف صورة');
      return;
    }
    
    if (file.size > 1 * 1024 * 1024) {
      showToast('حجم الصورة كبير جداً (الحد الأقصى 1MB)');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
      const iconData = {
        id: uid('icon'),
        data: e.target.result,
        name: file.name,
        uploadedAt: new Date().toISOString()
      };
      
      state.customIcons.unshift(iconData);
      saveAll();
      
      if (source === 'settings') {
        renderCustomIcons();
      } else if (source === 'modal') {
        renderIconsGrid([...ICONS_LIBRARY, ...state.customIcons.map(icon => icon.data)]);
      }
      
      showToast('✅ تم رفع الأيقونة بنجاح');
    };
    
    reader.onerror = function() {
      showToast('❌ فشل في رفع الأيقونة');
    };
    
    reader.readAsDataURL(file);
  }

  function renderCustomIcons() {
    if (!elements.customIconsGrid) return;
    
    elements.customIconsGrid.innerHTML = '';
    
    if (state.customIcons.length === 0) {
      elements.customIconsGrid.innerHTML = `
        <p style="text-align:center; color:#666; padding:20px;">
          لا توجد أيقونات مرفوعة
        </p>
      `;
      return;
    }
    
    state.customIcons.forEach((icon, index) => {
      const iconElement = document.createElement('div');
      iconElement.className = 'custom-icon-item';
      iconElement.innerHTML = `<img src="${icon.data}" alt="${icon.name}">`;
      
      iconElement.addEventListener('click', () => {
        const newSectionIcon = $('newSectionIcon');
        if (newSectionIcon) {
          newSectionIcon.value = icon.data;
          showToast('✅ تم اختيار الأيقونة');
        }
      });
      
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn secondary small';
      deleteBtn.innerHTML = '🗑️';
      deleteBtn.style.position = 'absolute';
      deleteBtn.style.top = '-5px';
      deleteBtn.style.left = '-5px';
      deleteBtn.style.padding = '2px 6px';
      deleteBtn.style.fontSize = '10px';
      
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('هل تريد حذف هذه الأيقونة؟')) {
          state.customIcons.splice(index, 1);
          saveAll();
          renderCustomIcons();
          showToast('🗑️ تم حذف الأيقونة');
        }
      });
      
      iconElement.style.position = 'relative';
      iconElement.appendChild(deleteBtn);
      elements.customIconsGrid.appendChild(iconElement);
    });
  }

  /* -------------------------
     Admin Mode Toggle
     ------------------------- */
  function toggleAdminMode() {
    adminMode = !adminMode;
    
    if (elements.adminControls) {
      elements.adminControls.style.display = adminMode ? 'block' : 'none';
    }
    
    if (elements.adminProductControls) {
      elements.adminProductControls.style.display = adminMode ? 'flex' : 'none';
    }
    
    if (elements.toggleAdminView) {
      elements.toggleAdminView.textContent = adminMode ? '👁️ إخفاء وضع المسؤول' : '👁️ وضع المسؤول';
      elements.toggleAdminView.classList.toggle('active', adminMode);
    }
    
    const activeSection = elements.sectionList?.querySelector('.section-btn.active');
    const currentSection = activeSection?.dataset.section;
    const searchTerm = elements.searchInput?.value || '';
    
    renderProducts(
      currentSection && currentSection !== 'ALL' ? currentSection : null,
      searchTerm
    );
    
    showToast(adminMode ? '🔓 تم تفعيل وضع المسؤول' : '🔒 تم إيقاف وضع المسؤول');
  }

  /* -------------------------
     Icons Modal Management
     ------------------------- */
  function openIconsModal(currentIcon = '') {
    const iconsModal = $('iconsModal');
    const iconsGrid = $('iconsGrid');
    const iconsSearch = $('iconsSearch');
    
    if (!iconsModal || !iconsGrid) return;
    
    renderIconsGrid([...ICONS_LIBRARY, ...state.customIcons.map(icon => icon.data)]);
    
    iconsModal.classList.add('show');
    
    if (iconsSearch) {
      iconsSearch.value = '';
      iconsSearch.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const allIcons = [...ICONS_LIBRARY, ...state.customIcons.map(icon => icon.data)];
        const filteredIcons = allIcons.filter(icon => 
          icon.toLowerCase().includes(searchTerm)
        );
        renderIconsGrid(filteredIcons);
      });
    }
    
    if (currentIcon) {
      setTimeout(() => {
        const currentIconElement = iconsGrid.querySelector(`[data-icon="${currentIcon}"]`);
        if (currentIconElement) {
          currentIconElement.classList.add('selected');
        }
      }, 100);
    }
  }

  function renderIconsGrid(icons) {
    const iconsGrid = $('iconsGrid');
    if (!iconsGrid) return;
    
    iconsGrid.innerHTML = '';
    
    icons.forEach(icon => {
      const iconElement = document.createElement('div');
      iconElement.className = 'icon-item';
      
      if (icon.startsWith('data:image') || icon.startsWith('http')) {
        iconElement.innerHTML = `<img src="${icon}" style="width:100%; height:100%; object-fit:cover;">`;
      } else {
        iconElement.textContent = icon;
      }
      
      iconElement.dataset.icon = icon;
      
      iconElement.addEventListener('click', () => {
        iconsGrid.querySelectorAll('.icon-item').forEach(item => {
          item.classList.remove('selected');
        });
        
        iconElement.classList.add('selected');
        
        const newSectionIcon = $('newSectionIcon');
        if (newSectionIcon) {
          newSectionIcon.value = icon;
        }
        
        setTimeout(() => {
          closeIconsModal();
        }, 300);
      });
      
      iconsGrid.appendChild(iconElement);
    });
  }

  function closeIconsModal() {
    const iconsModal = $('iconsModal');
    if (iconsModal) {
      iconsModal.classList.remove('show');
    }
  }

  /* -------------------------
     Rendering functions
     ------------------------- */
  function fillSectionSelects() {
    const selects = [elements.editSection].filter(Boolean);
    
    selects.forEach(select => {
      if (!select) return;
      
      select.innerHTML = '';
      
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'اختر القسم';
      placeholder.disabled = true;
      placeholder.selected = true;
      select.appendChild(placeholder);
      
      state.sections.forEach(section => {
        const option = document.createElement('option');
        option.value = section.name;
        option.textContent = `${section.icon} ${section.name}`;
        select.appendChild(option);
      });
    });
  }

  function renderSections() {
    if (!elements.sectionList) return;
    
    elements.sectionList.innerHTML = '';
    
    const allBtn = document.createElement('button');
    allBtn.className = 'section-btn active';
    allBtn.type = 'button';
    allBtn.dataset.section = 'ALL';
    allBtn.innerHTML = '🏪 الكل';
    allBtn.addEventListener('click', () => {
      qa('.section-btn').forEach(btn => btn.classList.remove('active'));
      allBtn.classList.add('active');
      renderProducts();
    });
    elements.sectionList.appendChild(allBtn);
    
    state.sections.forEach(section => {
      const btn = document.createElement('button');
      btn.className = 'section-btn';
      btn.type = 'button';
      btn.innerHTML = `${section.icon} ${section.name}`;
      btn.dataset.section = section.name;
      btn.addEventListener('click', () => {
        qa('.section-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderProducts(section.name);
      });
      elements.sectionList.appendChild(btn);
    });
    
    fillSectionSelects();
  }

  function renderProducts(filterSection = null, searchTerm = '') {
    if (!elements.productGrid) return;
    
    elements.productGrid.innerHTML = '';
    
    let filteredProducts = state.products.filter(product => {
      const matchesSection = !filterSection || filterSection === 'ALL' || product.section === filterSection;
      const matchesSearch = !searchTerm || product.name.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesSection && matchesSearch;
    });
    
    if (filteredProducts.length === 0) {
      elements.productGrid.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; color:#777; padding:40px 20px;">
          <p>لا توجد منتجات</p>
          ${searchTerm ? `<p>لم يتم العثور على منتجات تطابق "${searchTerm}"</p>` : ''}
        </div>
      `;
      return;
    }
    
    filteredProducts.forEach(product => {
      const card = document.createElement('div');
      card.className = `product-card ${adminMode ? 'admin-mode' : ''}`;
      
      card.innerHTML = `
        <img src="${product.image || 'https://via.placeholder.com/400x300?text=No+Image'}" 
             alt="${product.name}" 
             loading="lazy">
        <h4>${product.name}</h4>
        <p class="price">${Number(product.price).toFixed(2)} ج.م</p>
        <button class="add-to-cart" type="button" data-id="${product.id}">
          أضف للسلة 🛒
        </button>
        
        ${adminMode ? `
          <div class="product-actions">
            <button class="btn edit product-edit" type="button" data-id="${product.id}">
              ✏️ تعديل
            </button>
            <button class="btn secondary product-delete" type="button" data-id="${product.id}">
              🗑️ حذف
            </button>
          </div>
        ` : ''}
      `;
      
      const addToCartBtn = card.querySelector('.add-to-cart');
      if (addToCartBtn) {
        addToCartBtn.addEventListener('click', () => addToCart(product.id));
      }
      
      if (adminMode) {
        const editBtn = card.querySelector('.product-edit');
        const deleteBtn = card.querySelector('.product-delete');
        
        if (editBtn) {
          editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openEditModal(product.id);
          });
        }
        
        if (deleteBtn) {
          deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm(`هل تريد حذف المنتج "${product.name}"؟`)) {
              deleteProduct(product.id);
            }
          });
        }
      }
      
      elements.productGrid.appendChild(card);
    });
  }

  function updateMetro() {
    if (!elements.bannerTrack) return;
    
    const topProducts = state.products
      .slice()
      .sort((a, b) => (b.sold || 0) - (a.sold || 0))
      .slice(0, 8);
    
    if (topProducts.length === 0) {
      elements.bannerTrack.innerHTML = `
        <div style="padding:20px; text-align:center; color:#777;">
          لا توجد منتجات مميزة
        </div>
      `;
      return;
    }
    
    const itemsHtml = topProducts.map(product => `
      <div class="metro-item">
        <img src="${product.image || 'https://via.placeholder.com/400x300?text=No+Image'}" 
             alt="${product.name}"
             loading="lazy">
        <div style="text-align:center; margin-top:8px; font-size:14px; font-weight:bold;">
          ${product.name}
        </div>
      </div>
    `).join('');
    
    elements.bannerTrack.innerHTML = itemsHtml + itemsHtml;
  }

  /* -------------------------
     Admin functions
     ------------------------- */
  function renderAdminProducts() {
    if (!elements.adminProducts) return;
    
    elements.adminProducts.innerHTML = '';
    
    if (state.products.length === 0) {
      elements.adminProducts.innerHTML = `
        <p style="text-align:center; color:#666; padding:20px;">
          لا توجد منتجات
        </p>
      `;
      return;
    }
    
    state.products.forEach(product => {
      const card = document.createElement('div');
      card.className = 'admin-product-card';
      card.innerHTML = `
        <img src="${product.image || 'https://via.placeholder.com/400x300?text=No+Image'}" 
             alt="${product.name}">
        <div style="padding:8px 0;">
          <strong>${product.name}</strong>
        </div>
        <div>${Number(product.price).toFixed(2)} ج.م • ${product.section || ''}</div>
        <div style="margin-top:12px; display:flex; gap:8px; justify-content:center;">
          <button class="btn edit admin-edit" type="button" data-id="${product.id}">
            ✏️ تعديل
          </button>
          <button class="btn secondary admin-delete" type="button" data-id="${product.id}">
            🗑️ حذف
          </button>
        </div>
      `;
      
      elements.adminProducts.appendChild(card);
    });
    
    qa('.admin-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const productId = e.currentTarget.dataset.id;
        openEditModal(productId);
      });
    });
    
    qa('.admin-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const productId = e.currentTarget.dataset.id;
        if (confirm('هل تريد حذف هذا المنتج؟')) {
          deleteProduct(productId);
        }
      });
    });
  }

  function renderAdminSections() {
    if (!elements.adminSections) return;
    
    elements.adminSections.innerHTML = '';
    
    state.sections.forEach((section, index) => {
      const row = document.createElement('div');
      row.className = 'section-row';
      row.innerHTML = `
        <div class="section-icon-preview">${section.icon}</div>
        <input type="text" value="${section.name}" style="flex:1;" placeholder="اسم القسم">
        <input type="text" value="${section.icon}" class="section-icon-input" placeholder="أيقونة" maxlength="2">
        <div style="display:flex; gap:8px;">
          <button class="btn edit-sec" type="button">✏️</button>
          <button class="btn secondary delete-sec" type="button">🗑️</button>
        </div>
      `;
      
      const nameInput = row.querySelector('input[type="text"]:first-child');
      const iconInput = row.querySelector('.section-icon-input');
      const editBtn = row.querySelector('.edit-sec');
      const deleteBtn = row.querySelector('.delete-sec');
      const iconPreview = row.querySelector('.section-icon-preview');
      
      if (iconInput) {
        iconInput.addEventListener('input', () => {
          if (iconPreview) {
            iconPreview.textContent = iconInput.value || '❓';
          }
        });
      }
      
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          const newName = nameInput ? nameInput.value.trim() : '';
          const newIcon = iconInput ? iconInput.value.trim() : '';
          
          if (!newName) {
            if (nameInput) nameInput.value = section.name;
            showToast('اسم القسم لا يمكن أن يكون فارغ');
            return;
          }
          
          const oldName = state.sections[index].name;
          state.sections[index].name = newName;
          state.sections[index].icon = newIcon || '❓';
          
          state.products.forEach(product => {
            if (product.section === oldName) {
              product.section = newName;
            }
          });
          
          saveAll();
          renderSections();
          renderProducts();
          renderAdminProducts();
          renderAdminSections();
          showToast('✏️ تم تعديل القسم');
        });
      }
      
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          if (confirm('هل تريد حذف هذا القسم؟ سيتم حذف المنتجات التابعة له')) {
            const removedSection = state.sections.splice(index, 1)[0];
            state.products = state.products.filter(p => p.section !== removedSection.name);
            saveAll();
            renderSections();
            renderProducts();
            renderAdminProducts();
            renderAdminSections();
            showToast('🗑️ تم حذف القسم ومنتجاته');
            playSound('delete');
          }
        });
      }
      
      elements.adminSections.appendChild(row);
    });
  }

  /* -------------------------
     Edit/Add product modal
     ------------------------- */
  function openEditModal(productId = null) {
    state.editingProductId = productId;
    
    fillSectionSelects();
    if (elements.editPreview) {
      elements.editPreview.style.display = 'none';
      elements.editPreview.src = '';
    }
    
    if (productId) {
      const product = state.products.find(p => p.id === productId);
      if (!product) return;
      
      if (elements.editName) elements.editName.value = product.name;
      if (elements.editPrice) elements.editPrice.value = product.price;
      if (elements.editSection) elements.editSection.value = product.section || '';
      
      if (product.image && elements.editPreview) {
        elements.editPreview.src = product.image;
        elements.editPreview.style.display = 'block';
      }
    } else {
      if (elements.editName) elements.editName.value = '';
      if (elements.editPrice) elements.editPrice.value = '';
      if (elements.editSection) elements.editSection.value = '';
      if (elements.editImage) elements.editImage.value = '';
    }
    
    if (elements.editProductModal) {
      elements.editProductModal.classList.add('show');
    }
  }

  if (elements.editImage) {
    elements.editImage.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) {
        if (elements.editPreview) {
          elements.editPreview.style.display = 'none';
          elements.editPreview.src = '';
        }
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        showToast('الرجاء اختيار ملف صورة');
        return;
      }
      
      if (file.size > 5 * 1024 * 1024) {
        showToast('حجم الصورة كبير جداً (الحد الأقصى 5MB)');
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (elements.editPreview) {
          elements.editPreview.src = ev.target.result;
          elements.editPreview.style.display = 'block';
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (elements.saveEditBtn) {
    elements.saveEditBtn.addEventListener('click', async () => {
      const name = elements.editName ? elements.editName.value.trim() : '';
      const price = elements.editPrice ? parseFloat(elements.editPrice.value) : 0;
      const section = elements.editSection ? elements.editSection.value : '';
      
      if (!name) return showToast('أدخل اسم المنتج');
      if (!price || price <= 0) return showToast('أدخل سعراً صحيحاً');
      if (!section) return showToast('اختر قسم للمنتج');
      
      const file = elements.editImage ? elements.editImage.files?.[0] : null;
      
      if (state.editingProductId) {
        // تحديث منتج موجود
        const product = state.products.find(p => p.id === state.editingProductId);
        if (!product) return;
        
        product.name = name;
        product.price = price;
        product.section = section;
        
        if (file) {
          const reader = new FileReader();
          reader.onload = async (e) => {
            product.image = e.target.result;
            
            // تحديث في Supabase
            if (supabaseConnected && product.supabase_id) {
              await updateProductInSupabase(product.supabase_id, {
                name: product.name,
                price: product.price,
                section: product.section,
                image_url: product.image
              });
            }
            
            finalizeProductUpdate();
          };
          reader.readAsDataURL(file);
        } else {
          // تحديث في Supabase
          if (supabaseConnected && product.supabase_id) {
            await updateProductInSupabase(product.supabase_id, {
              name: product.name,
              price: product.price,
              section: product.section
            });
          }
          finalizeProductUpdate();
        }
      } else {
        // إضافة منتج جديد
        const newProduct = {
          id: uid('p'),
          name,
          price,
          section,
          image: 'https://via.placeholder.com/400x300?text=No+Image',
          sold: 0
        };
        
        if (file) {
          const reader = new FileReader();
          reader.onload = async (e) => {
            newProduct.image = e.target.result;
            
            // إضافة في Supabase
            if (supabaseConnected) {
              const supabaseProduct = await addProductToSupabase(newProduct);
              if (supabaseProduct) {
                newProduct.supabase_id = supabaseProduct.id;
              }
            }
            
            state.products.unshift(newProduct);
            finalizeProductUpdate();
          };
          reader.readAsDataURL(file);
        } else {
          // إضافة في Supabase
          if (supabaseConnected) {
            const supabaseProduct = await addProductToSupabase(newProduct);
            if (supabaseProduct) {
              newProduct.supabase_id = supabaseProduct.id;
            }
          }
          state.products.unshift(newProduct);
          finalizeProductUpdate();
        }
      }
      
      function finalizeProductUpdate() {
        saveAll();
        renderProducts();
        renderAdminProducts();
        showToast(state.editingProductId ? '✏️ تم تحديث المنتج' : '✅ تمت إضافة المنتج');
        playSound('add');
        
        if (elements.editProductModal) {
          elements.editProductModal.classList.remove('show');
        }
      }
    });
  }

  if (elements.cancelEditBtn) {
    elements.cancelEditBtn.addEventListener('click', () => {
      if (elements.editProductModal) {
        elements.editProductModal.classList.remove('show');
      }
    });
  }

  /* -------------------------
     Cart functionality
     ------------------------- */
  async function addToCart(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return;
    
    const existingItem = state.cart.find(item => item.id === productId);
    
    if (existingItem) {
      existingItem.qty++;
    } else {
      state.cart.push({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        image: product.image || 'https://via.placeholder.com/400x300?text=No+Image',
        qty: 1
      });
    }
    
    // تحديث العداد في Supabase
    product.sold = (product.sold || 0) + 1;
    if (supabaseConnected && product.supabase_id) {
      await updateProductInSupabase(product.supabase_id, {
        sold: product.sold
      });
    }
    
    saveAll();
    renderCart();
    playSound('add');
    showToast(`✅ تمت إضافة ${product.name}`);
    
    if (elements.cartSidebar) {
      elements.cartSidebar.classList.add('active');
    }
  }

  async function deleteProduct(productId) {
    const product = state.products.find(p => p.id === productId);
    
    // حذف من Supabase
    if (supabaseConnected && product && product.supabase_id) {
      const success = await deleteProductFromSupabase(product.supabase_id);
      if (!success) {
        showToast('❌ فشل حذف المنتج من السحابة');
        return;
      }
    }
    
    // حذف محلياً
    state.products = state.products.filter(p => p.id !== productId);
    saveAll();
    
    renderProducts();
    renderAdminProducts();
    showToast('🗑️ تم حذف المنتج');
    playSound('delete');
  }

  function renderCart() {
    if (!elements.cartItemsEl) return;
    
    elements.cartItemsEl.innerHTML = '';
    
    if (state.cart.length === 0) {
      elements.cartItemsEl.innerHTML = `
        <p style="text-align:center; color:#666; margin:40px 20px;">
          السلة فارغة
        </p>
      `;
      
      if (elements.cartTotalEl) elements.cartTotalEl.textContent = '0.00';
      if (elements.cartCountBadge) elements.cartCountBadge.textContent = '0';
      return;
    }
    
    let total = 0;
    
    state.cart.forEach((item, index) => {
      total += item.price * item.qty;
      
      const row = document.createElement('div');
      row.className = 'cart-item';
      row.innerHTML = `
        <img src="${item.image}" alt="${item.name}">
        <div style="flex:1;">
          <strong>${item.name}</strong>
          <div class="qty-controls">
            <button class="minus small" type="button" data-index="${index}">−</button>
            <span class="qty">${item.qty}</span>
            <button class="plus small" type="button" data-index="${index}">+</button>
          </div>
          <div class="price">${(item.price * item.qty).toFixed(2)} ج.م</div>
        </div>
        <button class="small remove" type="button" data-index="${index}">✖</button>
      `;
      
      elements.cartItemsEl.appendChild(row);
    });
    
    if (elements.cartTotalEl) elements.cartTotalEl.textContent = total.toFixed(2);
    if (elements.cartCountBadge) {
      elements.cartCountBadge.textContent = state.cart.reduce((sum, item) => sum + item.qty, 0);
    }
    
    qa('.plus').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        state.cart[index].qty++;
        saveAll();
        renderCart();
      });
    });
    
    qa('.minus').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        if (state.cart[index].qty > 1) {
          state.cart[index].qty--;
          saveAll();
          renderCart();
        } else {
          if (confirm('الكمية ستصبح صفر — حذف المنتج؟')) {
            state.cart.splice(index, 1);
            saveAll();
            renderCart();
            playSound('delete');
            showToast('🗑️ حُذف من السلة');
          }
        }
      });
    });
    
    qa('.remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const index = parseInt(e.currentTarget.dataset.index);
        if (confirm('حذف هذا المنتج من السلة؟')) {
          state.cart.splice(index, 1);
          saveAll();
          renderCart();
          playSound('delete');
          showToast('🗑️ حُذف من السلة');
        }
      });
    });
  }

  /* -------------------------
     Event listeners setup
     ------------------------- */
  function setupEventListeners() {
    // إدارة السلة
    if (elements.clearCartBtn) {
      elements.clearCartBtn.addEventListener('click', () => {
        if (state.cart.length === 0) return;
        if (confirm('هل تريد مسح السلة بالكامل؟')) {
          state.cart = [];
          saveAll();
          renderCart();
          showToast('🧹 تم مسح السلة');
        }
      });
    }
    
    if (elements.cartBtn) {
      elements.cartBtn.addEventListener('click', () => {
        if (elements.cartSidebar) {
          elements.cartSidebar.classList.toggle('active');
          renderCart();
        }
      });
    }
    
    if (elements.closeCartBtn) {
      elements.closeCartBtn.addEventListener('click', () => {
        if (elements.cartSidebar) {
          elements.cartSidebar.classList.remove('active');
        }
      });
    }
    
    document.addEventListener('click', (e) => {
      if (!elements.cartSidebar || !elements.cartSidebar.classList.contains('active')) return;
      
      const isClickInsideCart = elements.cartSidebar.contains(e.target);
      const isClickOnCartBtn = elements.cartBtn && elements.cartBtn.contains(e.target);
      
      if (!isClickInsideCart && !isClickOnCartBtn) {
        elements.cartSidebar.classList.remove('active');
      }
    });
    
    // أزرار تحكم المسؤول في الواجهة الرئيسية
    if (elements.addProductMain) {
      elements.addProductMain.addEventListener('click', () => {
        openEditModal(null);
      });
    }

    if (elements.deleteAllProductsMain) {
      elements.deleteAllProductsMain.addEventListener('click', () => {
        if (state.products.length === 0) return;
        if (confirm('هل تريد حذف كل المنتجات؟')) {
          state.products = [];
          saveAll();
          renderProducts();
          renderAdminProducts();
          showToast('💥 تم مسح جميع المنتجات');
        }
      });
    }
    
    // إدارة الطلبات والواتساب
    if (elements.checkoutBtn) {
      elements.checkoutBtn.addEventListener('click', () => {
        if (state.cart.length === 0) {
          showToast('السلة فارغة');
          return;
        }
        
        if (elements.checkoutModal) {
          elements.checkoutModal.classList.add('show');
        }
        
        const total = state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
        if (elements.checkoutSummary) {
          elements.checkoutSummary.innerHTML = 
            state.cart.map(item => 
              `${item.name} × ${item.qty} — ${(item.price * item.qty).toFixed(2)} ج.م`
            ).join('<br>') + 
            `<hr style="margin:10px 0;"><strong>الإجمالي: ${total.toFixed(2)} ج.م</strong>`;
        }
      });
    }
    
    if (elements.cancelCheckout) {
      elements.cancelCheckout.addEventListener('click', () => {
        if (elements.checkoutModal) {
          elements.checkoutModal.classList.remove('show');
        }
      });
    }
    
    if (elements.confirmCheckout) {
      elements.confirmCheckout.addEventListener('click', async () => {
        const name = elements.checkoutName ? elements.checkoutName.value.trim() : '';
        const phone = elements.checkoutPhone ? elements.checkoutPhone.value.trim() : '';
        
        if (!name) return showToast('أدخل الاسم الكامل');
        if (!phone) return showToast('أدخل رقم الهاتف');
        
        // حفظ الطلب
        const orderData = {
          id: uid('order'),
          customerName: name,
          customerPhone: phone,
          items: [...state.cart],
          total: state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0),
          status: 'pending',
          createdAt: new Date().toISOString()
        };
        
        state.orders.push(orderData);
        save(LS_KEYS.orders, state.orders);
        
        // حفظ في Supabase
        if (supabaseConnected) {
          const savedOrder = await saveOrderToSupabase(orderData);
          if (savedOrder) {
            showToast('✅ تم حفظ الطلب في السحابة');
          } else {
            showToast('⚠️ تم حفظ الطلب محلياً فقط');
          }
        } else {
          showToast('⚠️ تم حفظ الطلب محلياً فقط');
        }
        
        // إرسال الطلب عبر واتساب
        sendCartToWhatsApp(name, phone);
        
        // تفريغ السلة
        state.cart = [];
        saveAll();
        renderCart();
        
        if (elements.checkoutModal) {
          elements.checkoutModal.classList.remove('show');
        }
        
        showToast('✅ تم إرسال الطلب بنجاح');
      });
    }
    
    if (elements.cartWhatsappBtn) {
      elements.cartWhatsappBtn.addEventListener('click', () => {
        if (state.cart.length === 0) {
          showToast('السلة فارغة');
          return;
        }
        sendCartToWhatsApp();
      });
    }
    
    // إعدادات الإدارة
    if (elements.settingsBtn) {
      elements.settingsBtn.addEventListener('click', () => {
        if (elements.passwordModal) {
          elements.passwordModal.classList.add('show');
          if (elements.adminPassword) {
            elements.adminPassword.value = '';
            setTimeout(() => {
              elements.adminPassword.focus();
            }, 100);
          }
        }
      });
    }
    
    if (elements.passwordCancel) {
      elements.passwordCancel.addEventListener('click', () => {
        if (elements.passwordModal) {
          elements.passwordModal.classList.remove('show');
        }
      });
    }
    
    if (elements.passwordSubmit) {
      elements.passwordSubmit.addEventListener('click', () => {
        const password = elements.adminPassword ? elements.adminPassword.value.trim() : '';
        if (password === ADMIN_PASS) {
          if (elements.passwordModal) elements.passwordModal.classList.remove('show');
          if (elements.settingsModal) {
            elements.settingsModal.classList.add('show');
            initSettingsUI();
          }
          showToast('مرحباً بك يا مسؤول! 👑');
        } else {
          showToast('كلمة المرور غير صحيحة');
        }
      });
    }
    
    if (elements.adminPassword) {
      elements.adminPassword.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          elements.passwordSubmit.click();
        }
      });
    }
    
    if (elements.closeSettings) {
      elements.closeSettings.addEventListener('click', () => {
        if (elements.settingsModal) {
          elements.settingsModal.classList.remove('show');
        }
      });
    }
    
    // زر تبديل وضع المسؤول
    if (elements.toggleAdminView) {
      elements.toggleAdminView.addEventListener('click', toggleAdminMode);
    }
    
    // الألسنة في الإعدادات
    qa('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const tabName = tab.dataset.tab;
        
        qa('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        qa('.tab-content').forEach(c => c.classList.add('hidden'));
        const targetContent = $(`tab-${tabName}`);
        if (targetContent) targetContent.classList.remove('hidden');
        
        if (tabName === 'products') renderAdminProducts();
        if (tabName === 'sections') renderAdminSections();
        if (tabName === 'colors') {
          updateLogoPreview();
          renderCustomIcons();
        }
        if (tabName === 'database') {
          loadDatabaseSettings();
        }
      });
    });
    
    // إضافة قسم جديد
    if (elements.addSectionBtn && elements.newSectionName && elements.newSectionIcon) {
      elements.addSectionBtn.addEventListener('click', () => {
        const sectionName = elements.newSectionName.value.trim();
        const sectionIcon = elements.newSectionIcon.value.trim() || '❓';
        
        if (!sectionName) {
          showToast('اكتب اسم القسم');
          return;
        }
        
        state.sections.push({
          name: sectionName,
          icon: sectionIcon
        });
        
        elements.newSectionName.value = '';
        elements.newSectionIcon.value = '';
        
        saveAll();
        renderSections();
        renderAdminSections();
        showToast('✅ تم إضافة قسم');
      });
    }
    
    // فتح مكتبة الأيقونات
    if (elements.openIconsModal) {
      elements.openIconsModal.addEventListener('click', () => {
        const currentIcon = elements.newSectionIcon ? elements.newSectionIcon.value : '';
        openIconsModal(currentIcon);
      });
    }
    
    if (elements.closeIconsModal) {
      elements.closeIconsModal.addEventListener('click', closeIconsModal);
    }
    
    document.addEventListener('click', (e) => {
      const iconsModal = $('iconsModal');
      if (iconsModal && iconsModal.classList.contains('show')) {
        if (!iconsModal.contains(e.target) && e.target.id !== 'openIconsModal') {
          closeIconsModal();
        }
      }
    });
    
    // إضافة منتج جديد من الإدارة
    if (elements.addProductBtn) {
      elements.addProductBtn.addEventListener('click', () => {
        openEditModal(null);
      });
    }
    
    // حذف جميع المنتجات
    if (elements.deleteAllProductsBtn) {
      elements.deleteAllProductsBtn.addEventListener('click', () => {
        if (state.products.length === 0) return;
        if (confirm('هل تريد حذف كل المنتجات؟')) {
          state.products = [];
          saveAll();
          renderProducts();
          renderAdminProducts();
          showToast('💥 تم مسح جميع المنتجات');
        }
      });
    }
    
    // إعدادات الألوان
    if (elements.applyTheme) {
      elements.applyTheme.addEventListener('click', () => {
        state.theme.main = elements.mainColor ? elements.mainColor.value : state.theme.main;
        state.theme.bg = elements.bgColor ? elements.bgColor.value : state.theme.bg;
        state.theme.text = elements.textColor ? elements.textColor.value : state.theme.text;
        applyThemeToUI();
        saveAll();
        showToast('🎨 تم تطبيق الألوان');
      });
    }
    
    if (elements.resetTheme) {
      elements.resetTheme.addEventListener('click', () => {
        state.theme = { main: '#ffb300', bg: '#fafafa', text: '#222' };
        applyThemeToUI();
        saveAll();
        showToast('♻️ استعادة الافتراضي');
      });
    }
    
    // إدارة اللوجو
    if (elements.uploadLogoBtn && elements.logoUpload) {
      elements.uploadLogoBtn.addEventListener('click', () => {
        const file = elements.logoUpload.files[0];
        if (!file) {
          showToast('اختر صورة أولاً');
          return;
        }
        
        if (!file.type.startsWith('image/')) {
          showToast('الرجاء اختيار ملف صورة');
          return;
        }
        
        if (file.size > 2 * 1024 * 1024) {
          showToast('حجم الصورة كبير جداً (الحد الأقصى 2MB)');
          return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
          changeLogo(e.target.result);
          elements.logoUpload.value = '';
        };
        reader.readAsDataURL(file);
      });
    }
    
    if (elements.applyLogoUrl && elements.logoUrl) {
      elements.applyLogoUrl.addEventListener('click', () => {
        const url = elements.logoUrl.value.trim();
        if (!url) {
          showToast('أدخل رابط الصورة');
          return;
        }
        
        if (!url.startsWith('http')) {
          showToast('أدخل رابط صحيح يبدأ بـ http أو https');
          return;
        }
        
        changeLogo(url);
        elements.logoUrl.value = '';
      });
      
      elements.logoUrl.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          elements.applyLogoUrl.click();
        }
      });
    }
    
    if (elements.resetLogo) {
      elements.resetLogo.addEventListener('click', resetLogo);
    }
    
    // رفع الأيقونات من الإعدادات
    if (elements.uploadIconBtn && elements.iconUpload) {
      elements.uploadIconBtn.addEventListener('click', () => {
        const file = elements.iconUpload.files[0];
        uploadCustomIcon(file, 'settings');
        elements.iconUpload.value = '';
      });
    }

    // رفع الأيقونات من النافذة المنبثقة
    if (elements.uploadIconModalBtn && elements.iconUploadModal) {
      elements.uploadIconModalBtn.addEventListener('click', () => {
        const file = elements.iconUploadModal.files[0];
        uploadCustomIcon(file, 'modal');
        elements.iconUploadModal.value = '';
      });
    }
    
    // تغيير كلمة المرور
    if (elements.changePasswordBtn) {
      elements.changePasswordBtn.addEventListener('click', () => {
        const currentPass = elements.currentPassword ? elements.currentPassword.value.trim() : '';
        const newPass = elements.newPassword ? elements.newPassword.value.trim() : '';
        const confirmPass = elements.confirmPassword ? elements.confirmPassword.value.trim() : '';
        
        const error = changeAdminPassword(currentPass, newPass, confirmPass);
        
        if (error) {
          showToast(error);
        } else {
          showToast('✅ تم تغيير كلمة المرور بنجاح');
          if (elements.currentPassword) elements.currentPassword.value = '';
          if (elements.newPassword) elements.newPassword.value = '';
          if (elements.confirmPassword) elements.confirmPassword.value = '';
        }
      });
    }
    
    // إعدادات قاعدة البيانات
    if (elements.testConnection) {
      elements.testConnection.addEventListener('click', async () => {
        showToast('🔗 جاري اختبار الاتصال...');
        const success = await initializeSupabase();
        
        if (success) {
          showToast('✅ تم الاتصال بنجاح');
        } else {
          showToast('❌ فشل الاتصال');
        }
      });
    }
    
    if (elements.syncToCloud) {
      elements.syncToCloud.addEventListener('click', async () => {
        if (!supabaseConnected) {
          showToast('❌ غير متصل بقاعدة البيانات');
          return;
        }
        
        showToast('☁️ جاري رفع البيانات...');
        await syncProductsToSupabase();
      });
    }
    
    if (elements.syncFromCloud) {
      elements.syncFromCloud.addEventListener('click', async () => {
        if (!supabaseConnected) {
          showToast('❌ غير متصل بقاعدة البيانات');
          return;
        }
        
        showToast('📥 جاري جلب البيانات...');
        const cloudProducts = await loadProductsFromSupabase();
        
        if (cloudProducts.length > 0) {
          // دمج البيانات
          cloudProducts.forEach(cloudProduct => {
            const existingIndex = state.products.findIndex(p => p.supabase_id === cloudProduct.id);
            if (existingIndex === -1) {
              // منتج جديد من السحابة
              state.products.push({
                id: uid('p'),
                supabase_id: cloudProduct.id,
                name: cloudProduct.name,
                price: cloudProduct.price,
                section: cloudProduct.section,
                image: cloudProduct.image_url,
                sold: cloudProduct.sold || 0
              });
            }
          });
          
          saveAll();
          renderProducts();
          renderAdminProducts();
          showToast(`✅ تم جلب ${cloudProducts.length} منتج من السحابة`);
        } else {
          showToast('⚠️ لا توجد منتجات في السحابة');
        }
      });
    }
    
    if (elements.clearLocalData) {
      elements.clearLocalData.addEventListener('click', () => {
        if (confirm('هل تريد مسح جميع البيانات المحلية؟ هذا الإجراء لا يمكن التراجع عنه.')) {
          localStorage.clear();
          showToast('🗑️ تم مسح جميع البيانات المحلية');
          setTimeout(() => {
            location.reload();
          }, 2000);
        }
      });
    }
    
    // عناصر التحكم في الرأس
    if (elements.zoomIn) {
      elements.zoomIn.addEventListener('click', () => {
        state.zoom = Math.min(1.4, +(state.zoom + 0.1).toFixed(2));
        applyZoom();
      });
    }
    
    if (elements.zoomOut) {
      elements.zoomOut.addEventListener('click', () => {
        state.zoom = Math.max(0.8, +(state.zoom - 0.1).toFixed(2));
        applyZoom();
      });
    }
    
    if (elements.themeToggle) {
      elements.themeToggle.addEventListener('click', () => {
        state.darkMode = !state.darkMode;
        applyDark();
        saveAll();
        showToast(state.darkMode ? '🌙 وضع ليلي' : '🌤 وضع نهاري');
      });
    }
    
    // البحث
    if (elements.searchInput) {
      elements.searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.trim();
        const activeSection = elements.sectionList ? elements.sectionList.querySelector('.section-btn.active') : null;
        const sectionFilter = activeSection ? activeSection.dataset.section : null;
        
        renderProducts(
          sectionFilter && sectionFilter !== 'ALL' ? sectionFilter : null,
          searchTerm
        );
      });
    }
    
    // إيقاف المترو عند التمرير
    if (elements.bannerTrack) {
      elements.bannerTrack.addEventListener('mouseenter', () => {
        elements.bannerTrack.style.animationPlayState = 'paused';
      });
      
      elements.bannerTrack.addEventListener('mouseleave', () => {
        elements.bannerTrack.style.animationPlayState = 'running';
      });
    }
  }

  /* -------------------------
     WhatsApp integration
     ------------------------- */
  function sendCartToWhatsApp(name = '', phone = '') {
    if (state.cart.length === 0) {
      showToast('السلة فارغة');
      return;
    }
    
    let total = 0;
    let message = `مرحبًا، أود طلب المنتجات التالية من متجر الواحة فود:\n\n`;
    
    state.cart.forEach(item => {
      const itemTotal = item.price * item.qty;
      total += itemTotal;
      message += `🛒 ${item.name}\n`;
      message += `   الكمية: ${item.qty}\n`;
      message += `   السعر: ${item.price.toFixed(2)} ج.م\n`;
      message += `   الإجمالي: ${itemTotal.toFixed(2)} ج.م\n\n`;
    });
    
    message += `💰 الإجمالي الكلي: ${total.toFixed(2)} ج.م\n`;
    
    if (name && phone) {
      message += `\n👤 معلومات العميل:\n`;
      message += `   الاسم: ${name}\n`;
      message += `   الهاتف: ${phone}\n`;
    }
    
    message += `\nشكراً لكم ❤️`;
    
    const whatsappNumber = '201095985529';
    const encodedMessage = encodeURIComponent(message);
    const whatsappURL = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;
    
    window.open(whatsappURL, '_blank');
  }

  /* -------------------------
     Settings UI initialization
     ------------------------- */
  function loadDatabaseSettings() {
    if (elements.supabaseUrl) {
      elements.supabaseUrl.value = supabaseUrl;
    }
    
    if (supabaseConnected) {
      updateSyncStatus('✅ متصل بقاعدة البيانات', '#28a745');
    } else {
      updateSyncStatus('❌ غير متصل - اضغط اختبار الاتصال', '#dc3545');
    }
  }

  function initSettingsUI() {
    const firstTab = qa('.tab')[0];
    if (firstTab) {
      qa('.tab').forEach(t => t.classList.remove('active'));
      firstTab.classList.add('active');
      
      qa('.tab-content').forEach(c => c.classList.add('hidden'));
      const firstContent = $(`tab-${firstTab.dataset.tab}`);
      if (firstContent) firstContent.classList.remove('hidden');
    }
    
    updateLogoPreview();
    renderAdminProducts();
    renderAdminSections();
    fillSectionSelects();
    renderCustomIcons();
    loadDatabaseSettings();
  }

  /* -------------------------
     Initialization
     ------------------------- */
  async function init() {
    applyThemeToUI();
    applyDark();
    applyZoom();
    updateLogoPreview();
    renderSections();
    renderProducts();
    renderAdminProducts();
    renderAdminSections();
    renderCart();
    updateMetro();
    setupEventListeners();
    
    // محاولة الاتصال بـ Supabase تلقائياً
    showToast('🔄 جاري الاتصال بقاعدة البيانات...');
    supabaseConnected = await initializeSupabase();
    
    if (supabaseConnected) {
      // جلب البيانات من Supabase
      const cloudProducts = await loadProductsFromSupabase();
      if (cloudProducts.length > 0) {
        // دمج البيانات من السحابة مع البيانات المحلية
        cloudProducts.forEach(cloudProduct => {
          const existingProduct = state.products.find(p => p.supabase_id === cloudProduct.id);
          if (!existingProduct) {
            state.products.push({
              id: uid('p'),
              supabase_id: cloudProduct.id,
              name: cloudProduct.name,
              price: cloudProduct.price,
              section: cloudProduct.section,
              image: cloudProduct.image_url,
              sold: cloudProduct.sold || 0
            });
          }
        });
        saveAll();
        renderProducts();
        renderAdminProducts();
      }
    }
    
    showToast('مرحبًا بك في متجر الواحة فود! 🛍️', 2000);
  }

  // بدء التطبيق
  init();

  window.waha_v3 = {
    state,
    elements,
    supabase,
    functions: {
      renderProducts,
      renderSections,
      saveAll,
      addToCart,
      toggleAdminMode,
      initializeSupabase,
      syncProductsToSupabase
    }
  };

})();