// SPDX-License-Identifier: MIT
pragma solidity 0.8.17;

/**
 * @title TapeNameResolver
 * @notice Cryptographic alias & namespace resolution contract for the TapeOut protocol on OKX X Layer.
 * @dev Binds human-readable `.tape` usernames directly to raw wallet addresses and ERC-6551 Token Bound Containers.
 *      Enables players to send funds, wagers, and match challenges directly to `username.tape`.
 */
contract TapeNameResolver {
    event NameRegistered(string indexed nameHash, string name, address indexed owner, address indexed container);
    event NameTransferred(string indexed nameHash, string name, address indexed previousOwner, address indexed newOwner);
    event ContainerUpdated(string indexed nameHash, string name, address indexed container);
    event PrimaryNameSet(address indexed user, string name);
    event TextRecordSet(string indexed nameHash, string key, string value);

    // Forward resolution: normalized name -> raw wallet address
    mapping(string => address) private _names;

    // Container resolution: normalized name -> ERC-6551 backpack address
    mapping(string => address) private _containers;

    // Reverse resolution: raw wallet address -> primary .tape name
    mapping(address => string) private _primaryNames;

    // Text records: keccak256(name, key) -> value (avatars, bio, socials, realm)
    mapping(bytes32 => string) private _textRecords;

    /**
     * @dev Validates that the name contains only lowercase alphanumeric characters or hyphens,
     *      and length between 3 and 24 characters.
     */
    function _validateName(string memory name) internal pure {
        bytes memory b = bytes(name);
        require(b.length >= 3 && b.length <= 24, "Invalid length (3-24 chars)");
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 char = b[i];
            bool isLower = (char >= 0x61 && char <= 0x7A); // a-z
            bool isDigit = (char >= 0x30 && char <= 0x39); // 0-9
            bool isHyphen = (char == 0x2D);                // -
            require(isLower || isDigit || isHyphen, "Invalid characters (a-z, 0-9, -)");
        }
    }

    /**
     * @notice Register a .tape name and bind it to msg.sender.
     * @param name The desired username (without '.tape' suffix, e.g. 'champion' for 'champion.tape')
     * @param container Optional ERC-6551 Token Bound Account address (pass address(0) if not yet bound)
     */
    function register(string calldata name, address container) external {
        _validateName(name);
        require(_names[name] == address(0), "Name already claimed");

        _names[name] = msg.sender;
        if (container != address(0)) {
            _containers[name] = container;
        }

        // If player has no primary name, set this as primary automatically
        if (bytes(_primaryNames[msg.sender]).length == 0) {
            _primaryNames[msg.sender] = name;
            emit PrimaryNameSet(msg.sender, name);
        }

        emit NameRegistered(name, name, msg.sender, container);
    }

    /**
     * @notice Forward resolution: resolves a .tape name to raw wallet address.
     */
    function resolve(string calldata name) external view returns (address) {
        return _names[name];
    }

    /**
     * @notice Container resolution: resolves to ERC-6551 container or defaults to owner.
     */
    function resolveContainer(string calldata name) external view returns (address) {
        address container = _containers[name];
        if (container != address(0)) {
            return container;
        }
        return _names[name];
    }

    /**
     * @notice Reverse resolution: returns primary .tape name of a wallet address.
     */
    function primaryName(address user) external view returns (string memory) {
        return _primaryNames[user];
    }

    /**
     * @notice Set user's primary .tape name (must be owner of the name).
     */
    function setPrimaryName(string calldata name) external {
        require(_names[name] == msg.sender, "Caller not name owner");
        _primaryNames[msg.sender] = name;
        emit PrimaryNameSet(msg.sender, name);
    }

    /**
     * @notice Attach or update the ERC-6551 container address for a owned name.
     */
    function setContainer(string calldata name, address container) external {
        require(_names[name] == msg.sender, "Caller not name owner");
        _containers[name] = container;
        emit ContainerUpdated(name, name, container);
    }

    /**
     * @notice Transfer ownership of a .tape name to a new wallet.
     */
    function transferName(string calldata name, address newOwner) external {
        require(_names[name] == msg.sender, "Caller not name owner");
        require(newOwner != address(0), "New owner is zero address");

        _names[name] = newOwner;

        // If previous owner had this as primary, clear it
        if (keccak256(bytes(_primaryNames[msg.sender])) == keccak256(bytes(name))) {
            delete _primaryNames[msg.sender];
        }

        // If new owner has no primary name, make this their primary
        if (bytes(_primaryNames[newOwner]).length == 0) {
            _primaryNames[newOwner] = name;
            emit PrimaryNameSet(newOwner, name);
        }

        emit NameTransferred(name, name, msg.sender, newOwner);
    }

    /**
     * @notice Set a metadata text record (e.g. avatar, telegram, realm, twitter).
     */
    function setTextRecord(string calldata name, string calldata key, string calldata value) external {
        require(_names[name] == msg.sender, "Caller not name owner");
        bytes32 recordHash = keccak256(abi.encodePacked(name, ":", key));
        _textRecords[recordHash] = value;
        emit TextRecordSet(name, key, value);
    }

    /**
     * @notice Read a metadata text record.
     */
    function getTextRecord(string calldata name, string calldata key) external view returns (string memory) {
        bytes32 recordHash = keccak256(abi.encodePacked(name, ":", key));
        return _textRecords[recordHash];
    }
}
