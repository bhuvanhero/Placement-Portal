const QRCode = require('qrcode');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

class VerificationEngine {
    /**
     * Simulates scanning a certificate for genuineness.
     * In a real scenario, this would use OCR to extract data and cross-reference with a hash.
     */
    static async verifyCertificateGenuineness(filePath, studentData) {
        if (!studentData.roll_number) {
            return { verified: false, error: "Student roll number missing. Please update profile." };
        }
        // Simulation: Generate a hash based on student data and file content
        const fileBuffer = fs.readFileSync(filePath);
        const hash = crypto.createHash('sha256')
            .update(fileBuffer)
            .update(studentData.roll_number)
            .digest('hex');
            
        const stats = fs.statSync(filePath);
        if (stats.size > 100 && stats.size < 5000000) {
            return { verified: true, hash };
        }
        return { verified: false, error: "Invalid certificate format or potential tamper detect." };
    }

    /**
     * Checks if student data meets company requirements from our mock dataset.
     */
    static checkCriteria(student, criteria) {
        const errors = [];
        
        if (student.cgpa < criteria.min_cgpa) {
            errors.push(`CGPA requirement not met (Min: ${criteria.min_cgpa})`);
        }

        const parseS = (val) => {
            if (typeof val === 'string') {
                try { return JSON.parse(val); } catch(e) { return []; }
            }
            return Array.isArray(val) ? val : [];
        };

        const studentSkills = parseS(student.skills);
        const requiredSkills = parseS(criteria.required_skills);
        
        const missingSkills = requiredSkills.filter(skill => !studentSkills.includes(skill));
        if (missingSkills.length > 0) {
            errors.push(`Missing required skills: ${missingSkills.join(', ')}`);
        }

        if (criteria.preferred_branch && student.branch !== criteria.preferred_branch) {
            errors.push(`Branch mismatch (Requires: ${criteria.preferred_branch})`);
        }

        return {
            success: errors.length === 0,
            errors
        };
    }

    /**
     * Generates a VÆLIQ-QR Code linking to the public profile.
     */
    static async generateVerificationQR(studentId, verificationData) {
        const baseUrl = process.env.BACKEND_URL || 'http://localhost:5000';
        let publicUrl = `${baseUrl}/public/profile/${studentId}`;
        if (verificationData && verificationData.hash) {
            publicUrl += `?v=${verificationData.hash.substring(0, 10)}`;
        }
        
        try {
            const qrDir = path.join(__dirname, '../../uploads/qr');
            if (!fs.existsSync(qrDir)) fs.mkdirSync(qrDir, { recursive: true });

            const qrPath = path.join(qrDir, `qr_${studentId}.png`);
            await QRCode.toFile(qrPath, publicUrl, {
                color: {
                    dark: '#8b5cf6', // Indigo-600 (Luxurious)
                    light: '#ffffff'
                },
                width: 400,
                margin: 2
            });

            return `/uploads/qr/qr_${studentId}.png`;
        } catch (err) {
            console.error("QR Generation Error:", err);
            throw err;
        }
    }
}

module.exports = VerificationEngine;
