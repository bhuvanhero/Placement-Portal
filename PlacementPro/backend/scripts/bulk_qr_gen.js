const pool = require('../config/database');
const VerificationController = require('../controllers/verificationController');

async function reGenerateAll() {
    try {
        console.log("🚀 Re-generating ALL student QR codes with new URL...");
        
        const [students] = await pool.query('SELECT user_id, name FROM Students');
        
        console.log(`Processing ${students.length} students.`);

        for (const student of students) {
            try {
                process.stdout.write(`Re-generating for: ${student.name} (ID: ${student.user_id})... `);
                await VerificationController.generatePortfolioQR(student.user_id);
                console.log("✅ Done");
            } catch (err) {
                console.log(`❌ Failed: ${err.message}`);
            }
        }

        console.log("\n✨ Re-generation Complete!");
        process.exit(0);
    } catch (err) {
        console.error("Fatal Error during re-generation:", err);
        process.exit(1);
    }
}

reGenerateAll();
