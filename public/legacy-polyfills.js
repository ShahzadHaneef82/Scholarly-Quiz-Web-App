/*
 * Small, dependency-free compatibility shims for the older Android tablet.
 * The root layout loads this as a blocking script in <head> so it runs before
 * any Next.js module, including the framework chunks that reference globalThis.
 * Keep it ES5-only: it must parse on browsers older than the app's bundle.
 */
(function (global) {
  if (typeof global.globalThis === "undefined") {
    try {
      Object.defineProperty(global, "globalThis", {
        configurable: true,
        writable: true,
        value: global,
      });
    } catch (error) {
      global.globalThis = global;
      void error;
    }
  }

  if (typeof global.fetch === "function") {
    // Early Chrome versions defaulted fetch() credentials to "omit". The
    // modern default is "same-origin", which is required for server-action
    // POSTs to carry the session cookie. Make that default explicit without
    // overriding a caller that asked for a different credentials mode.
    var originalFetch = global.fetch;
    global.fetch = function fetchWithCredentials(input, init) {
      var options = init;
      if (options === undefined || options === null) {
        options = { credentials: "same-origin" };
      } else if (
        typeof options === "object" &&
        options.credentials === undefined
      ) {
        var copy = {};
        for (var key in options) {
          if (Object.prototype.hasOwnProperty.call(options, key)) {
            copy[key] = options[key];
          }
        }
        copy.credentials = "same-origin";
        options = copy;
      }
      return originalFetch.call(global, input, options);
    };
  }

  if (!Array.prototype.flat) {
    Object.defineProperty(Array.prototype, "flat", {
      configurable: true,
      writable: true,
      value: function flat(depth) {
        var level = depth === undefined ? 1 : Number(depth);
        if (isNaN(level) || level < 0) level = 0;
        var result = [];
        for (var i = 0; i < this.length; i++) {
          var value = this[i];
          if (level > 0 && Array.isArray(value)) {
            var nested = value.flat(level - 1);
            for (var j = 0; j < nested.length; j++) result.push(nested[j]);
          } else {
            result.push(value);
          }
        }
        return result;
      },
    });
  }

  if (!Array.prototype.flatMap) {
    Object.defineProperty(Array.prototype, "flatMap", {
      configurable: true,
      writable: true,
      value: function flatMap(callback, thisArg) {
        var mapped = [];
        for (var i = 0; i < this.length; i++) {
          mapped.push(callback.call(thisArg, this[i], i, this));
        }
        return mapped.flat(1);
      },
    });
  }

  if (!Object.fromEntries) {
    Object.fromEntries = function fromEntries(entries) {
      var result = {};
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        result[entry[0]] = entry[1];
      }
      return result;
    };
  }

  if (!Promise.allSettled) {
    Promise.allSettled = function allSettled(promises) {
      return Promise.all(
        Array.prototype.map.call(promises, function (promise) {
          return Promise.resolve(promise).then(
            function (value) {
              return { status: "fulfilled", value: value };
            },
            function (reason) {
              return { status: "rejected", reason: reason };
            },
          );
        }),
      );
    };
  }

  // React's server-action serializer probes for these constructors with
  // instanceof. Chrome 64-66 do not define them, and an undefined right-hand
  // side throws before the action can be sent.
  if (typeof global.BigInt64Array === "undefined") {
    global.BigInt64Array = function BigInt64Array() {};
  }
  if (typeof global.BigUint64Array === "undefined") {
    global.BigUint64Array = function BigUint64Array() {};
  }
})(typeof window !== "undefined" ? window : this);
