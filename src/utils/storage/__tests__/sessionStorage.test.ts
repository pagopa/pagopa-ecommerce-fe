import {
  SessionItems,
  getSessionItem,
  setSessionItem,
  removeSessionItem,
  clearStorage,
} from "../sessionStorage";

describe("sessionStorage utilities", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  describe("getSessionItem", () => {
    it("returns undefined when nothing is stored", () => {
      expect(getSessionItem(SessionItems.sessionToken)).toBeUndefined();
    });

    it("returns the stored string", () => {
      sessionStorage.setItem(SessionItems.sessionToken, "abc123");
      expect(getSessionItem(SessionItems.sessionToken)).toBe("abc123");
    });
  });

  describe("setSessionItem", () => {
    it("stores a string value under the given key", () => {
      setSessionItem(SessionItems.sessionToken, "hello");
      expect(sessionStorage.getItem(SessionItems.sessionToken)).toBe("hello");
    });

    it("does not throw when storage access is blocked", () => {
      const spy = jest
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation(() => {
          throw new DOMException("blocked", "SecurityError");
        });
      expect(() =>
        setSessionItem(SessionItems.sessionToken, "hello")
      ).not.toThrow();
      spy.mockRestore();
    });
  });

  describe("removeSessionItem", () => {
    it("removes the given key only", () => {
      sessionStorage.setItem(SessionItems.orderId, "order1");
      sessionStorage.setItem(SessionItems.correlationId, "corr1");
      removeSessionItem(SessionItems.orderId);
      expect(sessionStorage.getItem(SessionItems.orderId)).toBeNull();
      expect(sessionStorage.getItem(SessionItems.correlationId)).toBe("corr1");
    });

    it("does not throw when storage access is blocked", () => {
      const spy = jest
        .spyOn(Storage.prototype, "removeItem")
        .mockImplementation(() => {
          throw new DOMException("blocked", "SecurityError");
        });
      expect(() => removeSessionItem(SessionItems.orderId)).not.toThrow();
      spy.mockRestore();
    });
  });

  describe("clearStorage", () => {
    it("removes all items from sessionStorage", () => {
      sessionStorage.setItem("foo", "bar");
      sessionStorage.setItem("baz", "qux");
      clearStorage();
      expect(sessionStorage.getItem("foo")).toBeNull();
      expect(sessionStorage.getItem("baz")).toBeNull();
    });
  });
});
