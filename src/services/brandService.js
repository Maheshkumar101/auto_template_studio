/**
 * src/services/brandService.js
 *
 * Loads and returns an organization's brand profile from the database.
 * Throws a 404 error if the org does not exist, which the error handler
 * converts into a proper HTTP response.
 */

const prisma = require('../config/database');

/**
 * Fetch full brand profile for an organization.
 * @param {string} orgId - UUID of the organization.
 * @returns {Promise<object>} Organization row.
 * @throws {Error} 404 if organization not found.
 */
async function getOrgProfile(orgId) {
    const org = await prisma.organization.findUnique({ where: { id: orgId } });

    if (!org) {
        const err = new Error(`Organization not found: ${orgId}`);
        err.status = 404;
        throw err;
    }

    return org;
}

module.exports = { getOrgProfile };
