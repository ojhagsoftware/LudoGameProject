(function() {
    // Inject CSS for the message overlay
    const style = document.createElement('style');
    style.innerHTML = `
        #custom-msg-overlay {
            position: fixed;
            top: 0; left: 0; width: 100vw; height: 100vh;
            background: rgba(0, 0, 0, 0.75);
            backdrop-filter: blur(8px);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 99999;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.3s ease;
        }
        #custom-msg-overlay.active {
            opacity: 1;
            pointer-events: auto;
        }
        .msg-box {
            background: linear-gradient(145deg, #2c3e50, #1a252f);
            padding: 40px;
            border-radius: 20px;
            box-shadow: 0 15px 35px rgba(0, 0, 0, 0.5), inset 0 0 0 2px rgba(255, 255, 255, 0.1);
            text-align: center;
            max-width: 400px;
            width: 90%;
            transform: translateY(30px) scale(0.9);
            transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        #custom-msg-overlay.active .msg-box {
            transform: translateY(0) scale(1);
        }
        .msg-title {
            color: #ecf0f1;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 32px;
            margin: 0 0 15px 0;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 2px;
            text-shadow: 0 2px 5px rgba(0,0,0,0.5);
        }
        .msg-text {
            color: #bdc3c7;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-size: 18px;
            margin: 0 0 25px 0;
            line-height: 1.5;
        }
        .msg-btn {
            background: linear-gradient(to right, #27ae60, #2ecc71);
            color: white;
            border: none;
            padding: 12px 40px;
            font-size: 18px;
            font-weight: bold;
            border-radius: 50px;
            cursor: pointer;
            box-shadow: 0 4px 15px rgba(46, 204, 113, 0.4);
            transition: all 0.3s ease;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        .msg-btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 6px 20px rgba(46, 204, 113, 0.6);
            background: linear-gradient(to right, #2ecc71, #27ae60);
        }
        /* Red theme for errors/penalties */
        .msg-box.error {
            box-shadow: 0 15px 35px rgba(0, 0, 0, 0.5), inset 0 0 0 2px rgba(231, 76, 60, 0.5);
        }
        .msg-box.error .msg-title { color: #e74c3c; }
        .msg-box.error .msg-btn {
            background: linear-gradient(to right, #c0392b, #e74c3c);
            box-shadow: 0 4px 15px rgba(231, 76, 60, 0.4);
        }
        .msg-box.error .msg-btn:hover {
            background: linear-gradient(to right, #e74c3c, #c0392b);
            box-shadow: 0 6px 20px rgba(231, 76, 60, 0.6);
        }
    `;
    document.head.appendChild(style);

    // Create DOM structure
    const overlay = document.createElement('div');
    overlay.id = 'custom-msg-overlay';
    overlay.innerHTML = `
        <div class="msg-box" id="custom-msg-box">
            <h2 class="msg-title" id="custom-msg-title">Title</h2>
            <p class="msg-text" id="custom-msg-text">Message goes here.</p>
            <button class="msg-btn" id="custom-msg-btn">OK</button>
        </div>
    `;
    document.body.appendChild(overlay);

    // Close logic
    document.getElementById('custom-msg-btn').onclick = () => {
        overlay.classList.remove('active');
    };

    // Expose global function
    window.showMessage = function(title, text, isError = false, callback = null) {
        document.getElementById('custom-msg-title').innerText = title;
        document.getElementById('custom-msg-text').innerText = text;
        
        const box = document.getElementById('custom-msg-box');
        if (isError) {
            box.classList.add('error');
        } else {
            box.classList.remove('error');
        }

        overlay.classList.add('active');

        // Handle callback on close
        document.getElementById('custom-msg-btn').onclick = () => {
            overlay.classList.remove('active');
            if (callback) callback();
        };
    };
})();