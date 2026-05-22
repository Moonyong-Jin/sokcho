/**
 * ==========================================
 * 속초 여행 가이드 & 플래너 핵심 애플리케이션 로직
 * ==========================================
 */

document.addEventListener("DOMContentLoaded", () => {
  // 1. 애플리케이션 전역 상태 관리
  const AppState = {
    theme: localStorage.getItem("sokcho-theme") || "light",
    duration: parseInt(localStorage.getItem("sokcho-duration")) || 2, // 1, 2, 3일 코스
    activeDay: 1, // 현재 편집/조회 중인 일정의 날짜
    // 일정 데이터: { 1: [placeId, ...], 2: [...], 3: [...] }
    planner: JSON.parse(localStorage.getItem("sokcho-planner")) || { 1: [], 2: [], 3: [] },
    map: null,
    markers: [],
    routeLine: null,
    activeModalPlace: null
  };

  // 2. DOM 요소 레퍼런스
  const DOM = {
    html: document.documentElement,
    header: document.getElementById("main-header"),
    navMenu: document.getElementById("nav-menu"),
    navLinks: document.querySelectorAll(".nav-links a"),
    burgerMenu: document.getElementById("burger-menu"),
    themeBtn: document.getElementById("theme-btn"),
    themeIcon: document.getElementById("theme-icon"),
    
    // 명소 탐색 관련
    placesGrid: document.getElementById("places-grid-container"),
    categoryTabs: document.getElementById("category-tabs"),
    searchInput: document.getElementById("search-input"),
    
    // 플래너 관련
    tripDurationSelect: document.getElementById("trip-duration-select"),
    dayTabsContainer: document.getElementById("day-tabs-container"),
    plannerItemsList: document.getElementById("planner-items-list"),
    clearPlanBtn: document.getElementById("clear-plan-btn"),
    savePlanBtn: document.getElementById("save-plan-btn"),
    
    // 추천 코스 관련
    coursesContainer: document.getElementById("courses-container"),
    
    // 모달 관련
    detailModal: document.getElementById("detail-modal"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    modalCloseActionBtn: document.getElementById("modal-close-action-btn"),
    modalAddPlanBtn: document.getElementById("modal-add-plan-btn"),
    modalImg: document.getElementById("modal-img"),
    modalBadge: document.getElementById("modal-badge"),
    modalTitle: document.getElementById("modal-title"),
    modalShortDesc: document.getElementById("modal-short-desc"),
    modalDescription: document.getElementById("modal-description"),
    modalDuration: document.getElementById("modal-duration"),
    modalTips: document.getElementById("modal-tips"),
    modalTagsContainer: document.getElementById("modal-tags-container")
  };

  // ==========================================
  // [모듈 1] 초기 공통 UI 및 테마 설정
  // ==========================================
  
  function initCommonUI() {
    // 1) 테마 복원
    DOM.html.setAttribute("data-theme", AppState.theme);
    updateThemeToggleIcon();
    
    // 2) 헤더 스크롤 효과
    window.addEventListener("scroll", () => {
      if (window.scrollY > 50) {
        DOM.header.classList.add("scrolled");
      } else {
        DOM.header.classList.remove("scrolled");
      }
    });

    // 3) 모바일 햄버거 메뉴 토글
    DOM.burgerMenu.addEventListener("click", () => {
      DOM.navMenu.classList.toggle("active");
      DOM.burgerMenu.classList.toggle("toggle");
      
      // 버거 메뉴 애니메이션
      const spans = DOM.burgerMenu.querySelectorAll("span");
      if (DOM.navMenu.classList.contains("active")) {
        spans[0].style.transform = "rotate(-45deg) translate(-5px, 6px)";
        spans[1].style.opacity = "0";
        spans[2].style.transform = "rotate(45deg) translate(-5px, -6px)";
      } else {
        spans[0].style.transform = "none";
        spans[1].style.opacity = "1";
        spans[2].style.transform = "none";
      }
    });

    // 모바일 링크 클릭 시 닫기
    DOM.navLinks.forEach(link => {
      link.addEventListener("click", () => {
        DOM.navMenu.classList.remove("active");
        const spans = DOM.burgerMenu.querySelectorAll("span");
        spans[0].style.transform = "none";
        spans[1].style.opacity = "1";
        spans[2].style.transform = "none";
      });
    });

    // 4) 테마 전환 이벤트
    DOM.themeBtn.addEventListener("click", () => {
      AppState.theme = AppState.theme === "light" ? "dark" : "light";
      DOM.html.setAttribute("data-theme", AppState.theme);
      localStorage.setItem("sokcho-theme", AppState.theme);
      updateThemeToggleIcon();
      
      // Leaflet 지도 다시 그리기 (다크모드 필터용)
      if (AppState.map) {
        // 소소한 리프레시 유도
        AppState.map.invalidateSize();
      }
    });

    // 5) 네비게이션 액티브 메뉴 동적 감지 (Intersection Observer)
    const sections = document.querySelectorAll("section");
    const observerOptions = {
      root: null,
      rootMargin: "-20% 0px -60% 0px", // 스크롤 시 해당 섹션 중심이 올 때 활성화
      threshold: 0
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute("id");
          DOM.navLinks.forEach(link => {
            if (link.getAttribute("href") === `#${id}`) {
              link.classList.add("active");
            } else {
              link.classList.remove("active");
            }
          });
        }
      });
    }, observerOptions);

    sections.forEach(section => observer.observe(section));
    
    // 6) 가상 날씨 위젯 세부정보 다이내믹 설정 (속초의 사계절 감성 시뮬레이션)
    const date = new Date();
    const month = date.getMonth() + 1; // 1-12
    let temp = "19°C";
    let desc = "맑고 화창함";
    let icon = '<i class="fa-solid fa-sun" style="color: #f59e0b;"></i>';
    
    if (month >= 3 && month <= 5) {
      temp = "18°C";
      desc = "바람이 산들산들한 봄바다";
      icon = '<i class="fa-solid fa-cloud-sun" style="color: #f59e0b;"></i>';
    } else if (month >= 6 && month <= 8) {
      temp = "27°C";
      desc = "물놀이하기 좋은 푸른 바다";
      icon = '<i class="fa-solid fa-umbrella-beach" style="color: #0ea5e9;"></i>';
    } else if (month >= 9 && month <= 11) {
      temp = "16°C";
      desc = "설악산 단풍이 붉게 물드는 가을";
      icon = '<i class="fa-solid fa-leaf" style="color: #eab308;"></i>';
    } else {
      temp = "3°C";
      desc = "설악산 울산바위의 웅장한 설경";
      icon = '<i class="fa-solid fa-snowflake" style="color: #cbd5e1;"></i>';
    }
    
    document.getElementById("weather-temp").textContent = temp;
    document.getElementById("weather-desc").textContent = desc;
    document.getElementById("weather-ico").innerHTML = icon;
  }

  function updateThemeToggleIcon() {
    if (AppState.theme === "dark") {
      DOM.themeIcon.innerHTML = '<i class="fa-solid fa-moon" style="color: #a78bfa;"></i>';
    } else {
      DOM.themeIcon.innerHTML = '<i class="fa-solid fa-sun" style="color: #f59e0b;"></i>';
    }
  }

  // ==========================================
  // [모듈 2] 명소 탐색 및 필터 기능
  // ==========================================
  
  function renderPlaces(placesToRender) {
    DOM.placesGrid.innerHTML = "";
    
    if (placesToRender.length === 0) {
      DOM.placesGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 4rem; color: var(--text-muted);">
          <i class="fa-solid fa-magnifying-glass" style="font-size: 3rem; margin-bottom: 1.5rem; opacity: 0.3;"></i>
          <p style="font-size: 1.1rem; font-weight: 600;">검색 결과가 없습니다.</p>
          <p style="font-size: 0.9rem; margin-top: 0.5rem;">다른 검색어 또는 다른 카테고리를 선택해 보세요.</p>
        </div>
      `;
      return;
    }
    
    placesToRender.forEach(place => {
      const card = document.createElement("div");
      card.className = "place-card glass-panel";
      card.dataset.id = place.id;
      
      card.innerHTML = `
        <div class="place-card-img-wrapper">
          <span class="badge badge-${place.category} place-card-badge">${place.categoryKr}</span>
          <img src="${place.image}" alt="${place.name}" class="place-card-img" loading="lazy">
        </div>
        <div class="place-card-content">
          <h3 class="place-card-title">${place.name}</h3>
          <p class="place-card-desc">${place.shortDesc}</p>
          <div class="place-card-footer">
            <div class="place-card-info">
              <span><i class="fa-solid fa-hourglass-half"></i> ${place.duration}</span>
            </div>
            <div style="display: flex; gap: 0.5rem;">
              <button class="btn-secondary btn-detail-view" style="padding: 0.4rem 0.8rem; font-size: 0.75rem;">상세보기</button>
              <button class="btn-add-plan"><i class="fa-solid fa-plus"></i> 추가</button>
            </div>
          </div>
        </div>
      `;
      
      // 이벤트 바인딩
      card.querySelector(".btn-detail-view").addEventListener("click", (e) => {
        e.stopPropagation();
        openDetailModal(place);
      });
      
      card.querySelector(".btn-add-plan").addEventListener("click", (e) => {
        e.stopPropagation();
        addToPlanner(place.id);
      });
      
      // 카드 자체 클릭시에도 상세 모달 팝업
      card.addEventListener("click", () => {
        openDetailModal(place);
      });
      
      DOM.placesGrid.appendChild(card);
    });
  }

  function initFilterModule() {
    // 카테고리 필터 탭 클릭
    DOM.categoryTabs.addEventListener("click", (e) => {
      if (e.target.classList.contains("filter-tab")) {
        DOM.categoryTabs.querySelectorAll(".filter-tab").forEach(tab => tab.classList.remove("active"));
        e.target.classList.add("active");
        applyFilterAndSearch();
      }
    });

    // 검색어 키업 입력
    DOM.searchInput.addEventListener("input", () => {
      applyFilterAndSearch();
    });
  }

  function applyFilterAndSearch() {
    const selectedCategory = DOM.categoryTabs.querySelector(".filter-tab.active").dataset.category;
    const query = DOM.searchInput.value.trim().toLowerCase();
    
    const filtered = SOKCHO_PLACES.filter(place => {
      const matchCategory = selectedCategory === "all" || place.category === selectedCategory;
      const matchQuery = place.name.toLowerCase().includes(query) || 
                         place.shortDesc.toLowerCase().includes(query) || 
                         place.tags.some(tag => tag.toLowerCase().includes(query));
      return matchCategory && matchQuery;
    });
    
    renderPlaces(filtered);
  }

  // ==========================================
  // [모듈 3] 상세 정보 모달 다이얼로그
  // ==========================================
  
  function openDetailModal(place) {
    AppState.activeModalPlace = place;
    
    DOM.modalImg.src = place.image;
    DOM.modalImg.alt = place.name;
    DOM.modalBadge.className = `badge badge-${place.category}`;
    DOM.modalBadge.textContent = place.categoryKr;
    DOM.modalTitle.textContent = place.name;
    DOM.modalShortDesc.textContent = place.shortDesc;
    DOM.modalDescription.textContent = place.description;
    DOM.modalDuration.textContent = place.duration;
    DOM.modalTips.textContent = place.tips;
    
    DOM.modalTagsContainer.innerHTML = "";
    place.tags.forEach(tag => {
      const span = document.createElement("span");
      span.className = "modal-tag";
      span.textContent = `#${tag}`;
      DOM.modalTagsContainer.appendChild(span);
    });
    
    // 모달창 오픈 활성화
    DOM.detailModal.classList.add("active");
    DOM.html.style.overflow = "hidden"; // 배경 스크롤 차단
  }

  function closeDetailModal() {
    DOM.detailModal.classList.remove("active");
    DOM.html.style.overflow = "";
    AppState.activeModalPlace = null;
  }

  function initModalModule() {
    DOM.modalCloseBtn.addEventListener("click", closeDetailModal);
    DOM.modalCloseActionBtn.addEventListener("click", closeDetailModal);
    
    // 오버레이 바깥 클릭 시 닫기
    DOM.detailModal.addEventListener("click", (e) => {
      if (e.target === DOM.detailModal) {
        closeDetailModal();
      }
    });
    
    // 모달 내에서 일정에 추가
    DOM.modalAddPlanBtn.addEventListener("click", () => {
      if (AppState.activeModalPlace) {
        addToPlanner(AppState.activeModalPlace.id);
        closeDetailModal();
      }
    });
  }

  // ==========================================
  // [모듈 4] 여행 플래너 및 일정 상태 로직
  // ==========================================
  
  function initPlannerModule() {
    // 1) 여행 기간(1박2일 등) 변경 감지
    DOM.tripDurationSelect.value = AppState.duration.toString();
    DOM.tripDurationSelect.addEventListener("change", (e) => {
      const prevDuration = AppState.duration;
      AppState.duration = parseInt(e.target.value);
      localStorage.setItem("sokcho-duration", AppState.duration);
      
      // 기간이 늘어났을 때 새 빈 배열 확보
      for (let d = 1; d <= AppState.duration; d++) {
        if (!AppState.planner[d]) {
          AppState.planner[d] = [];
        }
      }
      
      // 현재 보고 있던 활성 Day가 새로 설정한 기간보다 크다면 조정
      if (AppState.activeDay > AppState.duration) {
        AppState.activeDay = AppState.duration;
      }
      
      savePlannerState();
      renderPlannerDaysTabs();
      renderPlannerList();
      updateMapRoute();
    });

    // 2) 전체 비우기 버튼
    DOM.clearPlanBtn.addEventListener("click", () => {
      if (confirm("정말로 일정표의 모든 방문 장소들을 비우시겠습니까?")) {
        for (let d = 1; d <= 3; d++) {
          AppState.planner[d] = [];
        }
        savePlannerState();
        renderPlannerList();
        updateMapRoute();
        showNotification("일정표를 성공적으로 비웠습니다.", "info");
      }
    });

    // 3) 일정 공유하기/저장 버튼 (Mockup 피드백)
    DOM.savePlanBtn.addEventListener("click", () => {
      let planSummary = `🌊 [속초여행 플래너] 나의 ${AppState.duration}일 코스 일정표\n\n`;
      let totalPlacesCount = 0;
      
      for (let d = 1; d <= AppState.duration; d++) {
        const placeIds = AppState.planner[d] || [];
        planSummary += `📅 Day ${d}:\n`;
        if (placeIds.length === 0) {
          planSummary += `  - 아직 등록된 일정이 없습니다.\n`;
        } else {
          placeIds.forEach((id, idx) => {
            const place = SOKCHO_PLACES.find(p => p.id === id);
            if (place) {
              planSummary += `  ${idx + 1}. ${place.name} (${place.categoryKr})\n`;
              totalPlacesCount++;
            }
          });
        }
        planSummary += `\n`;
      }
      
      if (totalPlacesCount === 0) {
        showNotification("플래너에 먼저 하나 이상의 장소를 추가해 주세요!", "error");
        return;
      }
      
      planSummary += `💡 Tip: 이 텍스트를 친구나 일행에게 카카오톡/문자로 전달해 일정을 공유하세요!\n`;
      
      // 클립보드 복사 시도
      navigator.clipboard.writeText(planSummary).then(() => {
        alert(`${planSummary}\n\n✔️ 일정 텍스트 요약이 클립보드에 깔끔하게 복사되었습니다! 원하는 곳에 붙여넣기(Ctrl+V) 하세요.`);
      }).catch(() => {
        alert(planSummary);
      });
    });

    // 초기 빌드
    renderPlannerDaysTabs();
    renderPlannerList();
  }

  // 일정 저장
  function savePlannerState() {
    localStorage.setItem("sokcho-planner", JSON.stringify(AppState.planner));
  }

  // Day 탭 그리기
  function renderPlannerDaysTabs() {
    DOM.dayTabsContainer.innerHTML = "";
    
    for (let d = 1; d <= AppState.duration; d++) {
      const tab = document.createElement("button");
      tab.className = `planner-day-tab ${AppState.activeDay === d ? "active" : ""}`;
      tab.textContent = `Day ${d}`;
      tab.dataset.day = d;
      
      tab.addEventListener("click", () => {
        DOM.dayTabsContainer.querySelectorAll(".planner-day-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        AppState.activeDay = d;
        renderPlannerList();
        updateMapRoute();
      });
      
      DOM.dayTabsContainer.appendChild(tab);
    }
  }

  // 플래너에 장소 추가
  function addToPlanner(placeId) {
    const activeList = AppState.planner[AppState.activeDay] || [];
    
    // 하루 일정이 너무 꽉 차는 것을 방지 (목업 제한)
    if (activeList.length >= 8) {
      showNotification("하루 최대 8개의 코스만 일정에 추가할 수 있습니다.", "error");
      return;
    }
    
    activeList.push(placeId);
    AppState.planner[AppState.activeDay] = activeList;
    
    savePlannerState();
    renderPlannerList();
    updateMapRoute();
    
    // 추가 완료 안내 토스트
    const place = SOKCHO_PLACES.find(p => p.id === placeId);
    showNotification(`'${place.name}'를 Day ${AppState.activeDay} 일정에 추가했습니다!`, "success");
  }

  // 일정 리스트 그리기
  function renderPlannerList() {
    const listContainer = DOM.plannerItemsList;
    listContainer.innerHTML = "";
    
    const currentList = AppState.planner[AppState.activeDay] || [];
    
    if (currentList.length === 0) {
      listContainer.innerHTML = `
        <div class="planner-empty-state">
          <i class="fa-solid fa-map-pin"></i>
          <p>Day ${AppState.activeDay}에 추가된 장소가 없습니다.<br>원하는 속초 명소의 <strong>[+ 추가]</strong>를 눌러 채워보세요!</p>
        </div>
      `;
      return;
    }
    
    currentList.forEach((placeId, index) => {
      const place = SOKCHO_PLACES.find(p => p.id === placeId);
      if (!place) return;
      
      const item = document.createElement("div");
      item.className = "planner-item";
      item.dataset.index = index;
      
      item.innerHTML = `
        <div class="planner-item-num">${index + 1}</div>
        <img src="${place.image}" alt="${place.name}" class="planner-item-img">
        <div class="planner-item-details">
          <div class="planner-item-name">${place.name}</div>
          <div class="planner-item-cat">${place.categoryKr} · 소요 ${place.duration}</div>
        </div>
        <div class="planner-item-actions">
          <button class="btn-planner-action move-up" title="순서 위로" ${index === 0 ? "style='opacity: 0.3; pointer-events: none;'" : ""}>
            <i class="fa-solid fa-chevron-up"></i>
          </button>
          <button class="btn-planner-action move-down" title="순서 아래로" ${index === currentList.length - 1 ? "style='opacity: 0.3; pointer-events: none;'" : ""}>
            <i class="fa-solid fa-chevron-down"></i>
          </button>
          <button class="btn-planner-action remove" title="일정에서 삭제">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      `;
      
      // 순서 이동 및 삭제 이벤트 핸들러
      item.querySelector(".move-up").addEventListener("click", () => movePlannerItem(index, -1));
      item.querySelector(".move-down").addEventListener("click", () => movePlannerItem(index, 1));
      item.querySelector(".remove").addEventListener("click", () => removePlannerItem(index));
      
      listContainer.appendChild(item);
    });
  }

  // 순서 바꾸기
  function movePlannerItem(index, direction) {
    const list = AppState.planner[AppState.activeDay];
    const targetIndex = index + direction;
    
    if (targetIndex < 0 || targetIndex >= list.length) return;
    
    // 교환(Swap)
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    
    savePlannerState();
    renderPlannerList();
    updateMapRoute();
  }

  // 일정에서 제거
  function removePlannerItem(index) {
    const list = AppState.planner[AppState.activeDay];
    const removedId = list.splice(index, 1)[0];
    
    savePlannerState();
    renderPlannerList();
    updateMapRoute();
    
    const place = SOKCHO_PLACES.find(p => p.id === removedId);
    showNotification(`'${place.name}'를 일정에서 해제했습니다.`, "info");
  }

  // ==========================================
  // [모듈 5] Leaflet.js 지도 연동 로직
  // ==========================================
  
  function initMapModule() {
    // 속초 시청 부근 중심
    const sokchoCenter = [38.2070, 128.5918];
    
    // 맵 초기화
    AppState.map = L.map("map", {
      center: sokchoCenter,
      zoom: 12,
      zoomControl: false // 줌 버튼 위치 커스텀을 위해 숨김
    });
    
    // 오픈스트리트맵 타일 레이어 연동
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(AppState.map);
    
    // 줌 조절 버튼을 우하단으로 배치
    L.control.zoom({
      position: 'bottomright'
    }).addTo(AppState.map);
    
    // 지도 뷰 포트가 찌그러지는 현상 방지
    setTimeout(() => {
      AppState.map.invalidateSize();
    }, 400);
  }

  // 지도 위의 마커 및 Polyline 루트 업데이트
  function updateMapRoute() {
    if (!AppState.map) return;
    
    // 1) 기존 마커 및 선 전체 클리어
    AppState.markers.forEach(marker => AppState.map.removeLayer(marker));
    AppState.markers = [];
    
    if (AppState.routeLine) {
      AppState.map.removeLayer(AppState.routeLine);
      AppState.routeLine = null;
    }
    
    const currentList = AppState.planner[AppState.activeDay] || [];
    const coordinates = [];
    
    // 2) 마커 올리기
    currentList.forEach((placeId, index) => {
      const place = SOKCHO_PLACES.find(p => p.id === placeId);
      if (!place) return;
      
      const latlng = [place.lat, place.lng];
      coordinates.push(latlng);
      
      // 아름다운 커스텀 원형 숫자 마커 아이콘 제작
      const color = AppState.theme === 'dark' ? '#FF6B6B' : '#088395';
      const circleHtml = `
        <div style="
          background-color: ${color};
          color: #ffffff;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 3px solid #ffffff;
          box-shadow: 0 4px 10px rgba(0,0,0,0.3);
          font-weight: 900;
          font-size: 0.85rem;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Montserrat', sans-serif;
        ">
          ${index + 1}
        </div>
      `;
      
      const customIcon = L.divIcon({
        html: circleHtml,
        className: 'custom-map-marker',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      
      // 지도에 마커 등록
      const marker = L.marker(latlng, { icon: customIcon }).addTo(AppState.map);
      
      // 미려한 팝업 바인딩
      marker.bindPopup(`
        <div style="font-family: 'Noto Sans KR', sans-serif; padding: 0.2rem; min-width: 140px;">
          <h4 style="margin-bottom: 0.3rem; font-weight: 700; color: var(--primary);">${place.name}</h4>
          <p style="font-size: 0.75rem; color: #64748b; margin-bottom: 0.5rem;">${place.categoryKr}</p>
          <span style="font-size: 0.75rem; font-weight: 600; background: #e0f2fe; color: #0369a1; padding: 0.15rem 0.4rem; border-radius: 4px;">방문 순서: ${index + 1}번</span>
        </div>
      `);
      
      AppState.markers.push(marker);
    });
    
    // 3) 마커들을 잇는 루트 라인 그리기
    if (coordinates.length >= 2) {
      const lineColor = AppState.theme === 'dark' ? '#FF6B6B' : '#088395';
      AppState.routeLine = L.polyline(coordinates, {
        color: lineColor,
        weight: 4,
        opacity: 0.8,
        dashArray: '8, 8', // 멋진 점선 효과
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(AppState.map);
      
      // 모든 마커가 화면에 다 쏙 들어오게 지도 뷰 바운딩 맞춤
      const bounds = L.latLngBounds(coordinates);
      AppState.map.fitBounds(bounds, {
        padding: [50, 50],
        maxZoom: 14
      });
    } else if (coordinates.length === 1) {
      // 마커가 딱 한 개면 거기로 뷰포트 스무스하게 이동
      AppState.map.setView(coordinates[0], 13, { animate: true });
    } else {
      // 0개면 속초 기본 중심으로 초기화
      AppState.map.setView([38.2070, 128.5918], 12, { animate: true });
    }
  }

  // ==========================================
  // [모듈 6] 추천 코스 모듈 및 연동
  // ==========================================
  
  function initCoursesModule() {
    DOM.coursesContainer.innerHTML = "";
    
    SOKCHO_COURSES.forEach(course => {
      const card = document.createElement("div");
      card.className = "course-card glass-panel";
      
      // 타임라인 프리뷰 텍스트 구성
      let timelineHtml = "";
      course.days.forEach(d => {
        const placeNames = d.places.map(pid => {
          const place = SOKCHO_PLACES.find(p => p.id === pid);
          return place ? place.name : "";
        }).join(" → ");
        
        timelineHtml += `
          <div class="timeline-day">
            <h5>Day ${d.day}</h5>
            <div class="timeline-places">${placeNames}</div>
          </div>
        `;
      });
      
      card.innerHTML = `
        <div class="course-duration">${course.duration} 추천</div>
        <h3 class="course-title">${course.name}</h3>
        <p class="course-desc">${course.desc}</p>
        <div class="course-timeline">
          ${timelineHtml}
        </div>
        <button class="btn-primary btn-load-course"><i class="fa-solid fa-route"></i> 이 코스로 일정 가져오기</button>
      `;
      
      // 플래너 가져오기 이벤트 바인딩
      card.querySelector(".btn-load-course").addEventListener("click", () => {
        loadCourseToPlanner(course);
      });
      
      DOM.coursesContainer.appendChild(card);
    });
  }

  // 추천 코스를 플래너 상태에 밀어 넣기
  function loadCourseToPlanner(course) {
    const msg = `'${course.name}' 일정을 플래너로 불러오시겠습니까?\n주의: 기존 작성 중이던 모든 Day의 일정 데이터가 추천 코스로 대체됩니다.`;
    
    if (confirm(msg)) {
      // 1) 플래너 전체 초기화
      for (let d = 1; d <= 3; d++) {
        AppState.planner[d] = [];
      }
      
      // 2) 코스 데이터를 일수에 맞게 복사
      course.days.forEach(d => {
        AppState.planner[d.day] = [...d.places];
      });
      
      // 3) 기간 설정 맞춤
      const courseDaysCount = course.days.length;
      AppState.duration = courseDaysCount;
      AppState.activeDay = 1; // 1일차부터 보여주기
      
      // UI 동기화
      DOM.tripDurationSelect.value = AppState.duration.toString();
      localStorage.setItem("sokcho-duration", AppState.duration);
      
      savePlannerState();
      renderPlannerDaysTabs();
      renderPlannerList();
      updateMapRoute();
      
      // 플래너 편집 섹션으로 화면 스무스 스크롤 이동
      document.getElementById("planner").scrollIntoView({ behavior: "smooth" });
      
      showNotification(`'${course.name}' 일정을 성공적으로 연동했습니다!`, "success");
    }
  }

  // ==========================================
  // [모듈 7] 사용자 피드백 안내 토스트 알림
  // ==========================================
  
  function showNotification(message, type = "success") {
    // 기존 토스트 제거
    const oldToast = document.querySelector(".sokcho-toast");
    if (oldToast) oldToast.remove();
    
    const toast = document.createElement("div");
    toast.className = `sokcho-toast sokcho-toast-${type}`;
    
    let icon = '<i class="fa-solid fa-circle-check"></i>';
    let bgColor = "linear-gradient(135deg, #088395, #0A4D68)";
    
    if (type === "info") {
      icon = '<i class="fa-solid fa-circle-info"></i>';
      bgColor = "linear-gradient(135deg, #0a4d68, #052e40)";
    } else if (type === "error") {
      icon = '<i class="fa-solid fa-circle-exclamation"></i>';
      bgColor = "linear-gradient(135deg, #ff6b6b, #dc2626)";
    }
    
    toast.style.cssText = `
      position: fixed;
      bottom: 2rem;
      right: 2rem;
      background: ${bgColor};
      color: #ffffff;
      padding: 1rem 1.8rem;
      border-radius: 50px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.25);
      z-index: 9999;
      display: flex;
      align-items: center;
      gap: 0.8rem;
      font-weight: 700;
      font-size: 0.95rem;
      opacity: 0;
      transform: translateY(20px);
      transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
      pointer-events: none;
    `;
    
    toast.innerHTML = `${icon} <span>${message}</span>`;
    document.body.appendChild(toast);
    
    // 리플로우 강제 후 나타나기
    setTimeout(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    }, 50);
    
    // 3.5초 뒤 자동 파괴
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(20px)";
      setTimeout(() => {
        toast.remove();
      }, 350);
    }, 3500);
  }

  // ==========================================
  // [초기화 컨트롤러] 전체 기능 활성화 및 맵 바인딩
  // ==========================================
  
  function initializeApp() {
    initCommonUI();
    renderPlaces(SOKCHO_PLACES);
    initFilterModule();
    initModalModule();
    initMapModule();
    initPlannerModule();
    initCoursesModule();
    
    // 최초 1회 맵 루트 및 동선 렌더링
    setTimeout(() => {
      updateMapRoute();
    }, 500);
  }

  initializeApp();
});
