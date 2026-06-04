// script.js

document.addEventListener('DOMContentLoaded', () => {
    const track = document.getElementById('newsTrack');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    // Selectăm toate cardurile de știri
    const cards = document.querySelectorAll('.news-card');
    
    let currentIndex = 0;
    // Numărul de carduri vizibile în același timp pe ecran
    const visibleCards = 3; 
    // Calculăm numărul maxim de pași pe care îi putem face la dreapta
    const maxIndex = cards.length - visibleCards;

    // Funcția care execută animația prin deplasare pe axa X
    function updateCarousel() {
        if (cards.length === 0) return;
        
        // Luăm lățimea exactă a unui card și spațiul dintre ele (gap = 24px)
        const cardWidth = cards[0].getBoundingClientRect().width;
        const gap = 24; 
        
        // Calculăm distanța totală de translație
        const moveDistance = currentIndex * (cardWidth + gap);
        
        // Aplicăm proprietatea CSS transform pentru o animație hardware-accelerated și fluidă
        track.style.transform = `translateX(-${moveDistance}px)`;
    }

    // Animație la click pe săgeata Dreapta
    nextBtn.addEventListener('click', () => {
        if (currentIndex < maxIndex) {
            currentIndex++;
        } else {
            currentIndex = 0; // Se întoarce la început dacă ajunge la capăt (buclă)
        }
        updateCarousel();
    });

    // Animație la click pe săgeata Stânga
    prevBtn.addEventListener('click', () => {
        if (currentIndex > 0) {
            currentIndex--;
        } else {
            currentIndex = maxIndex; // Se duce la final dacă ești pe prima poziție și apeși înapoi
        }
        updateCarousel();
    });

    // Re-calculare poziție în caz că utilizatorul redimensionează fereastra browserului
    window.addEventListener('resize', () => {
        updateCarousel();
    });
});