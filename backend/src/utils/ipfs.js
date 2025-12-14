const { create } = require('ipfs-http-client');
require('dotenv').config();

// Create IPFS client
const ipfsClient = create({
  host: process.env.IPFS_HOST || 'localhost',
  port: process.env.IPFS_PORT || 5001,
  protocol: process.env.IPFS_PROTOCOL || 'http'
});

/**
 * Upload data to IPFS and return the CID
 * @param {Object} data - The data to upload
 * @returns {Promise<string>} The CID of the uploaded data
 */
async function uploadToIPFS(data) {
  try {
    // Convert data to JSON string
    const jsonData = JSON.stringify(data);
    
    // Upload to IPFS
    const result = await ipfsClient.add(jsonData);
    
    console.log(`Uploaded to IPFS with CID: ${result.cid.toString()}`);
    return result.cid.toString();
  } catch (error) {
    console.error('Error uploading to IPFS:', error);
    throw new Error('Failed to upload to IPFS');
  }
}

/**
 * Retrieve data from IPFS by CID
 * @param {string} cid - The CID of the data to retrieve
 * @returns {Promise<Object>} The retrieved data
 */
async function getFromIPFS(cid) {
  try {
    // Get data from IPFS
    const stream = ipfsClient.cat(cid);
    
    // Convert stream to string
    let data = '';
    for await (const chunk of stream) {
      data += chunk.toString();
    }
    
    // Parse JSON
    return JSON.parse(data);
  } catch (error) {
    console.error('Error retrieving from IPFS:', error);
    throw new Error('Failed to retrieve from IPFS');
  }
}

module.exports = {
  uploadToIPFS,
  getFromIPFS
};