package com.synccraft;

import com.synccraft.model.TextOperation;
import com.synccraft.service.OperationalTransformationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class OperationalTransformationServiceTest {

    private OperationalTransformationService otService;

    @BeforeEach
    void setUp() {
        otService = new OperationalTransformationService();
    }

    @Test
    @DisplayName("Apply INSERT operation to text buffer")
    void testApplyInsert() {
        String initial = "Hello World";
        TextOperation op = TextOperation.builder()
                .opType("INSERT")
                .position(5)
                .text(",")
                .build();

        String result = otService.applyOperationToContent(initial, op);
        assertEquals("Hello, World", result);
    }

    @Test
    @DisplayName("Apply DELETE operation to text buffer")
    void testApplyDelete() {
        String initial = "Hello, World";
        TextOperation op = TextOperation.builder()
                .opType("DELETE")
                .position(5)
                .text(",")
                .build();

        String result = otService.applyOperationToContent(initial, op);
        assertEquals("Hello World", result);
    }

    @Test
    @DisplayName("Transform two concurrent INSERT operations - opA position after opB")
    void testTransformConcurrentInsertsShiftRight() {
        // Initial text: "ABC"
        // Client A (userA) inserts "X" at pos 3 -> "ABCX"
        // Client B (userB) inserts "Y" at pos 1 -> "AYBC"
        TextOperation opA = TextOperation.builder()
                .userId("userA")
                .opType("INSERT")
                .position(3)
                .text("X")
                .build();

        TextOperation opB = TextOperation.builder()
                .userId("userB")
                .opType("INSERT")
                .position(1)
                .text("Y")
                .build();

        TextOperation transformedA = otService.transformTwo(opA, opB);
        // opB inserted 1 char at pos 1, so opA (at pos 3) must shift right by 1 to pos 4
        assertEquals(4, transformedA.getPosition());
        assertEquals("X", transformedA.getText());
    }

    @Test
    @DisplayName("Transform INSERT vs DELETE - opA insert after opB delete region")
    void testTransformInsertAfterDeleteShiftLeft() {
        // Initial: "Hello World"
        // opB deletes "Hello " (len 6) at pos 0
        // opA inserts "!" at pos 11
        TextOperation opA = TextOperation.builder()
                .userId("userA")
                .opType("INSERT")
                .position(11)
                .text("!")
                .build();

        TextOperation opB = TextOperation.builder()
                .userId("userB")
                .opType("DELETE")
                .position(0)
                .text("Hello ")
                .build();

        TextOperation transformedA = otService.transformTwo(opA, opB);
        // opA position shifts left by 6 from 11 to 5
        assertEquals(5, transformedA.getPosition());
    }

    @Test
    @DisplayName("Transform history sequence convergence")
    void testTransformAgainstHistory() {
        String doc = "Alpha Beta";

        TextOperation hist1 = TextOperation.builder()
                .opId("op1")
                .opType("INSERT")
                .position(0)
                .text("Prefix ")
                .serverVersion(1)
                .build();

        TextOperation incoming = TextOperation.builder()
                .opId("op2")
                .opType("INSERT")
                .position(6) // Pointing to after 'Alpha' in original "Alpha Beta"
                .text(" Gamma")
                .clientVersion(0)
                .build();

        TextOperation transformed = otService.transformAgainstHistory(incoming, List.of(hist1));

        // Transformed incoming position shifts by length of "Prefix " (7) -> 6 + 7 = 13
        assertEquals(13, transformed.getPosition());
    }
}
