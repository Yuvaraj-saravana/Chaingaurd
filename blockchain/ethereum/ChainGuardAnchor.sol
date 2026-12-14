// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ChainGuardAnchor
 * @notice Anchors off-chain encrypted question paper SHA-256 hashes and tamper/freeze status on Ethereum Sepolia.
 * @dev Never stores raw question paper content on-chain; only cryptographic fingerprints and lifecycle status.
 */
contract ChainGuardAnchor {
    struct PaperAnchor {
        string paperId;
        string subjectCode;
        string fileSha256Hash;
        string status;
        address anchoredBy;
        uint256 updatedAt;
        bool exists;
    }

    mapping(string => PaperAnchor) private papers;
    string[] private paperIds;

    event PaperAnchored(
        string indexed paperIdHash,
        string paperId,
        string subjectCode,
        string fileSha256Hash,
        string status,
        address indexed actor,
        uint256 timestamp
    );

    /**
     * @notice Register a newly uploaded encrypted question paper hash on-chain.
     */
    function registerPaper(
        string calldata paperId,
        string calldata subjectCode,
        string calldata fileSha256Hash
    ) external {
        require(bytes(paperId).length > 0, "paperId required");
        require(bytes(fileSha256Hash).length > 0, "fileSha256Hash required");

        if (!papers[paperId].exists) {
            paperIds.push(paperId);
        }

        papers[paperId] = PaperAnchor({
            paperId: paperId,
            subjectCode: subjectCode,
            fileSha256Hash: fileSha256Hash,
            status: "REGISTERED",
            anchoredBy: msg.sender,
            updatedAt: block.timestamp,
            exists: true
        });

        emit PaperAnchored(
            paperId,
            paperId,
            subjectCode,
            fileSha256Hash,
            "REGISTERED",
            msg.sender,
            block.timestamp
        );
    }

    /**
     * @notice Update lifecycle or tamper/freeze status of an anchored paper.
     */
    function updatePaperStatus(
        string calldata paperId,
        string calldata status,
        string calldata fileSha256Hash
    ) external {
        require(bytes(paperId).length > 0, "paperId required");
        require(bytes(status).length > 0, "status required");

        PaperAnchor storage record = papers[paperId];
        if (!record.exists) {
            paperIds.push(paperId);
            record.paperId = paperId;
            record.exists = true;
        }

        if (bytes(fileSha256Hash).length > 0) {
            record.fileSha256Hash = fileSha256Hash;
        }
        record.status = status;
        record.anchoredBy = msg.sender;
        record.updatedAt = block.timestamp;

        emit PaperAnchored(
            paperId,
            paperId,
            record.subjectCode,
            record.fileSha256Hash,
            status,
            msg.sender,
            block.timestamp
        );
    }

    /**
     * @notice Query anchored paper proof by ID.
     */
    function getPaper(string calldata paperId)
        external
        view
        returns (
            string memory subjectCode,
            string memory fileSha256Hash,
            string memory status,
            address anchoredBy,
            uint256 updatedAt,
            bool exists
        )
    {
        PaperAnchor memory p = papers[paperId];
        return (p.subjectCode, p.fileSha256Hash, p.status, p.anchoredBy, p.updatedAt, p.exists);
    }

    /**
     * @notice Total number of unique papers anchored on this contract.
     */
    function getPaperCount() external view returns (uint256) {
        return paperIds.length;
    }
}
