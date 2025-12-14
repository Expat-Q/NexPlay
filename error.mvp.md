This error **has only one meaning** in the context of a minting transaction:

---

# ✅ **Root Cause**

**You passed `undefined` somewhere that must be a BigInt.**

This usually happens when **waitForTransactionReceipt**, **writeContract**, **publicClient.getTransaction**, or **sendTransaction** is given:

* `value: undefined`
* `gas: undefined`
* `gasPrice: undefined`
* `nonce: undefined`
* `chainId: undefined`
* `maxFeePerGas: undefined`
* `maxPriorityFeePerGas: undefined`

or even worse:

* **the transaction hash you're waiting for is undefined.**

Because Viem/Wagmi will internally do:

```ts
BigInt(undefined)  // ❌ throws this error
```

This directly leads to:

```
Error minting NFT: TypeError: Cannot convert undefined to a BigInt
```

---

# 🎯 **99% LIKELY LOCATION OF ERROR IN YOUR CASE**

You likely did something like this:

```ts
const hash = await writeContract({...}) 
const receipt = await waitForTransactionReceipt({ hash })
```

But **hash is undefined**.

This means `writeContract` DID NOT return a hash.

Common reasons:

1. **writeContract failed silently** (maybe wrong args)
2. **writeContract threw an error but you're catching it incorrectly**
3. **Your contract function returned nothing**
4. You are calling `waitForTransactionReceipt({ hash: undefined })`

---

# ✅ **How to Confirm Quickly**

Add this before calling `waitForTransactionReceipt`:

```ts
console.log("MINT HASH:", hash);
```

If you see:

```
MINT HASH: undefined
```

that’s your whole error.

---

# 🔥 **Most Common Mistake**

Passing an undefined number:

```ts
value: BigInt(price) // but price = undefined
```

or:

```ts
gas: BigInt(gasLimit) // gasLimit undefined
```

or:

```ts
args: [playerId, squadId, undefined] // one undefined argument
```

or:

```ts
chainId: chain?.id // chain undefined
```

---

# ✅ **Fix Example**

If your code looks like this:

```ts
const { hash } = await writeContract({
    address,
    abi,
    functionName: "mint",
    args: [metadataUri],   // maybe undefined?
    value: BigInt(price)   // maybe undefined?
});
```

Add:

```ts
console.log("args", metadataUri, price);
```

---

# 🧠 **If you're using Wagmi v2 or Viem**

Make sure you're doing:

```ts
const hash = await writeContract({...});
await waitForTransactionReceipt({ hash });
```

NOT:

```ts
const { hash } = await writeContract({...});  // ❌ wagmi no longer returns object
```

In v2, writeContract returns **string**.

---

