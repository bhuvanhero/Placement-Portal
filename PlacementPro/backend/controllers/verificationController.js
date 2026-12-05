const pool = require('../config/database');
const VerificationEngine = require('../utils/verification');
const path = require('path');

class VerificationController {
    /**
     * Handles student certificate upload and criteria check.
     */
    static async uploadAndVerify(req, res) {
        try {
            const userId = req.user.id;
            const { company_id, title, issuer } = req.body;
            
            if (!req.file) {
                return res.status(400).json({ success: false, message: "No certificate file provided." });
            }

            // 1. Fetch Student Data
            const [students] = await pool.query('SELECT * FROM Students WHERE user_id = ?', [userId]);
            if (students.length === 0) return res.status(404).json({ success: false, message: "Student not found." });
            const student = students[0];

            // 2. Fetch Company Criteria
            const [criteria] = await pool.query('SELECT * FROM CompanyCriteria WHERE id = ?', [company_id]);
            if (criteria.length === 0) return res.status(404).json({ success: false, message: "Company criteria not found." });
            const company = criteria[0];

            // 3. Verify Certificate Genuineness (Simulated)
            const genuineness = await VerificationEngine.verifyCertificateGenuineness(req.file.path, student);
            if (!genuineness.verified) {
                return res.status(403).json({ success: false, message: genuineness.error });
            }

            // 4. Check Criteria
            const matching = VerificationEngine.checkCriteria(student, company);
            if (!matching.success) {
                return res.status(400).json({ 
                    success: false, 
                    message: "Profile does not meet company requirements.",
                    errors: matching.errors 
                });
            }

            // 5. Generate QR Code
            const qrPath = await VerificationEngine.generateVerificationQR(userId, genuineness);

            // 6. DB Update: Register Certification and QR
            await pool.query(`
                INSERT INTO Certifications (student_id, title, issuer, certificate_path, verification_status, verification_hash)
                VALUES (?, ?, ?, ?, 'verified', ?)
            `, [userId, title, issuer, req.file.path, genuineness.hash]);

            await pool.query('UPDATE Students SET qr_code_path = ?, verification_score = verification_score + 10 WHERE user_id = ?', [qrPath, userId]);

            res.json({
                success: true,
                message: "VÆLIQ-QR Generated Successfully! Your profile is now verified for " + company.company_name,
                qr_code_url: qrPath
            });

        } catch (err) {
            console.error("Verification Error:", err);
            res.status(500).json({ success: false, message: "Internal server error during verification." });
        }
    }

    /**
     * Retrieves Student Verification Status.
     */
    static async getVerificationStatus(req, res) {
        try {
            const [students] = await pool.query('SELECT qr_code_path, verification_score FROM Students WHERE user_id = ?', [req.user.id]);
            const [certs] = await pool.query('SELECT title, issuer, verification_status, created_at FROM Certifications WHERE student_id = ?', [req.user.id]);
            
            const student = students[0] || { qr_code_path: null, verification_score: 0 };

            res.json({
                success: true,
                qr_code: student.qr_code_path,
                score: student.verification_score,
                certifications: certs
            });
        } catch (err) {
            console.error("Status Error:", err);
            res.status(500).json({ success: false, message: "Error fetching status." });
        }
    }
    /**
     * Generates a Portfolio QR without specific verification data.
     * Used for general profile sharing.
     */
    static async generatePortfolioQR(studentId) {
        const qrPath = await VerificationEngine.generateVerificationQR(studentId);
        await pool.query('UPDATE Students SET qr_code_path = ? WHERE user_id = ?', [qrPath, studentId]);
        return qrPath;
    }
}

module.exports = VerificationController;
