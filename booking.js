
import { supabase } from "./supabase-config.js";
import { firebaseConfigured, db } from "./firebase-init.js";
import { BUSINESS_WHATSAPP } from "./firebase-config.js";

import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  setDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const form = document.getElementById("bookingForm");

if (form) {
  const message = document.getElementById("bookingMessage");
  const button = form.querySelector('button[type="submit"]');

  let isSubmitting = false;

  const showMessage = (text, type = "error") => {
    message.textContent = text;
    message.className = `form-message ${type}`;
  };

  // Set minimum delivery date
  const dateInput = form.elements.deliveryDate;

  if (dateInput) {
    const today = new Date();
    const localDate = new Date(
      today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);

    dateInput.min = localDate;
  }

  // Timeout helper
  function withTimeout(promise, milliseconds, label) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(label + " timed out. Please try again."));
      }, milliseconds);

      promise.then(
        value => {
          clearTimeout(timer);
          resolve(value);
        },
        error => {
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  // Upload customer photo to Supabase
  async function uploadCustomerPhoto(bookingId, photoFile) {
    if (!photoFile || photoFile.size === 0) return null;

    if (!["image/jpeg", "image/png", "image/webp"].includes(photoFile.type)) {
      throw new Error("Please select a JPG, PNG or WEBP image.");
    }

    if (photoFile.size > 5 * 1024 * 1024) {
      throw new Error("Photo must be smaller than 5 MB.");
    }

    const safeName = photoFile.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    const photoPath =
      `${bookingId}/${Date.now()}-${safeName}`;

    const { data, error } = await supabase.storage
      .from("customer-reference-photos")
      .upload(photoPath, photoFile, {
        contentType: photoFile.type,
        upsert: false
      });

    if (error) throw error;

    return data.path;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSubmitting) return;

    if (!firebaseConfigured || !db) {
      showMessage("Firebase is not connected. Please try again later.");
      return;
    }

    const data = new FormData(form);

    const customerName = String(
      data.get("customerName") || ""
    ).trim();

    const phone = String(data.get("phone") || "").trim();
    const workType = String(data.get("workType") || "");
    const deliveryDate = String(data.get("deliveryDate") || "");
    const requirements = String(
      data.get("requirements") || ""
    ).trim();

    const file = data.get("referencePhoto");

    if (!customerName || !phone || !workType) {
      showMessage("Please fill all required fields.");
      return;
    }

    if (file && file.size > 0) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        showMessage("Please select a JPG, PNG or WEBP image.");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        showMessage("Image must be smaller than 5 MB.");
        return;
      }
    }

    isSubmitting = true;
    button.disabled = true;
    button.textContent = "Saving booking...";

    let bookingSaved = false;
    let bookingId = "";

    try {
      showMessage("Saving your booking...", "notice");

      // STEP 1: Save booking details in Firebase
      const bookingRef = await withTimeout(
        addDoc(collection(db, "bookings"), {
          customerName,
          phone,
          workType,
          deliveryDate,
          requirements,
          status: "New",
          totalAmount: 0,
          advanceAmount: 0,
          balanceAmount: 0,
          referencePhotoUrl: "",
          createdAt: serverTimestamp()
        }),
        30000,
        "Booking save"
      );

      bookingSaved = true;
      bookingId = bookingRef.id;

      // STEP 2: Upload photo to Supabase
      let photoNote = "";

      if (file && file.size > 0) {
        try {
          button.textContent = "Uploading reference photo...";
          showMessage("Booking saved. Uploading your photo...", "notice");

          const photoPath = await withTimeout(
            uploadCustomerPhoto(bookingId, file),
            60000,
            "Photo upload"
          );

          // Save photo location in Firebase
          await withTimeout(
            setDoc(
              doc(db, "bookings", bookingId, "private", "photo"),
              {
                photoPath,
                storageProvider: "supabase",
                createdAt: serverTimestamp()
              }
            ),
            20000,
            "Photo details save"
          );

        } catch (photoError) {
          console.error("Supabase photo upload error:", photoError);

          photoNote =
            " Your booking is saved, but the photo could not be uploaded. Please send it through WhatsApp.";
        }
      }

      // STEP 3: Show success message
      showMessage(
  `Booking successful! Your Booking ID is ${bookingId}.${photoNote}`,
  "success"
);

alert(
  `🎉 Booking Successful!\n\n` +
  `Booking ID: ${bookingId}\n\n` +
  `Thank you for choosing Mohana Aari Work!`
);

      // STEP 4: WhatsApp notification
      if (BUSINESS_WHATSAPP) {
        const waText =
          `Hello Mohana Aari Work!\n` +
          `I submitted a booking.\n` +
          `Booking ID: ${bookingId}\n` +
          `Name: ${customerName}\n` +
          `Work: ${workType}\n` +
          `Please confirm my order.`;

        const waLink = document.createElement("a");

        waLink.href =
          `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(waText)}`;

        waLink.target = "_blank";
        waLink.rel = "noopener";
        waLink.className = "booking-whatsapp";
        waLink.textContent = "Send booking details on WhatsApp";

        message.appendChild(document.createElement("br"));
        message.appendChild(waLink);
      }

      form.reset();

    } catch (error) {
      console.error("Booking submission error:", error);

      if (bookingSaved) {
        showMessage(
          `Your booking ${bookingId} was saved, but another step failed. Please contact us on WhatsApp.`,
          "error"
        );
      } else {
        showMessage(
          error.code === "permission-denied"
            ? "Firebase permission denied. Please check Firestore rules."
            : error.message || "Booking failed. Please try again.",
          "error"
        );
      }

    } finally {
      isSubmitting = false;
      button.disabled = false;
      button.innerHTML =
        'Submit Booking <i class="fa-solid fa-arrow-right"></i>';
    }
  });
}
