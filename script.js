(function() {
    const LUDO_PATH = "./Ludo/LudoIndex.html";
    const SNAKE_LADDER_PATH = "./Ladder-and-Snake/DiceIndex.html";
    
    // Helper: safe navigation with optional small delay to ensure visual feedback
    function navigateTo(url) {
      if (!url) {
        console.warn("navigation target missing");
        return;
      }
      // Simple redirect - works for relative paths
      window.location.href = url;
    }
    
    const ludoButton = document.getElementById("btnLudo");
    const snakeButton = document.getElementById("btnSnake");
    
    // also add click listeners to parent cards for better touch area, but avoid double trigger
    const ludoCard = document.querySelector('.game-card[data-game="ludo"]');
    const snakeCard = document.querySelector('.game-card[data-game="snake"]');
    
    // Handler with optional micro event guard
    function createHandler(path, gameName) {
      return function(event) {
        // prevent any accidental event bubbling (though not necessary here)
        if (event) {
          event.stopPropagation?.(); 
          // optional: visual feedback (add quick ripple effect class)
          const targetElem = event.currentTarget;
          if (targetElem && targetElem.classList) {
            targetElem.style.transform = "scale(0.98)";
            setTimeout(() => {
              if (targetElem) targetElem.style.transform = "";
            }, 100);
          }
        }
        console.log(`🕹️ Navigating to ${gameName}: ${path}`);
        navigateTo(path);
      };
    }
    
    // Attach event listeners to buttons (primary)
    if (ludoButton) {
      ludoButton.addEventListener("click", createHandler(LUDO_PATH, "LUDO"));
    } else {
      console.error("Ludo button not found!");
    }
    
    if (snakeButton) {
      snakeButton.addEventListener("click", createHandler(SNAKE_LADDER_PATH, "LADDER AND SNAKE"));
    } else {
      console.error("Snake & Ladder button not found!");
    }
    
    if (ludoCard) {
      ludoCard.addEventListener("click", (e) => {
        const isButtonClicked = e.target.closest('.game-btn');
        if (isButtonClicked) return;
        navigateTo(LUDO_PATH);
      });
    }
    
    if (snakeCard) {
      snakeCard.addEventListener("click", (e) => {
        const isButtonClicked = e.target.closest('.game-btn');
        if (isButtonClicked) return;
        navigateTo(SNAKE_LADDER_PATH);
      });
    }
    
    if (document.createElement("link").relList && document.createElement("link").relList.supports("prefetch")) {
      const prefetchLudo = document.createElement("link");
      prefetchLudo.rel = "prefetch";
      prefetchLudo.href = LUDO_PATH;
      document.head.appendChild(prefetchLudo);
      
      const prefetchSnake = document.createElement("link");
      prefetchSnake.rel = "prefetch";
      prefetchSnake.href = SNAKE_LADDER_PATH;
      document.head.appendChild(prefetchSnake);
    }
    
    const allGameBtns = [ludoButton, snakeButton].filter(Boolean);
    allGameBtns.forEach(btn => {
      btn.setAttribute("tabindex", "0");
    });
  })();