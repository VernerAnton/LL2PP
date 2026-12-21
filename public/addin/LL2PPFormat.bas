Attribute VB_Name = "LL2PPFormat"
' LL2PP PowerPoint add-in: finishes decks made by LL2PP.
'
' Decks from LL2PP already have the company theme, bold schools and real bullets. What only
' PowerPoint can do is shrink overflowing text to fit its box, and it does that only when the
' text is laid out again. So this touches every text box once (Calibri, single line spacing,
' shrink-to-fit switched off and on), which makes PowerPoint redo the layout.
'
' It runs by itself when a deck made by LL2PP opens (the app marks its decks with a hidden
' "LL2PP" document property), and from the "Format LL2PP deck" button on the Add-ins tab.
Option Explicit

Private Const MARKER As String = "LL2PP"
Private Const TO_FORMAT As String = "format"
Private Const FORMATTED As String = "formatted"
Private Const BAR_NAME As String = "LL2PP"

Private Events As AppEvents

' PowerPoint runs this when it loads the add-in (every time PowerPoint starts)
Public Sub Auto_Open()
    Set Events = New AppEvents
    Set Events.App = Application
    AddButton
End Sub

Public Sub Auto_Close()
    On Error Resume Next
    Application.CommandBars(BAR_NAME).Delete
    Set Events = Nothing
End Sub

' Called when a presentation has opened: formats it if LL2PP made it and it isn't done yet
Public Sub FormatIfLL2PP(ByVal pres As Presentation)
    On Error GoTo Failed
    If MarkerValue(pres) = TO_FORMAT Then
        FormatDeck pres
        SetMarker pres, FORMATTED
    End If
    Exit Sub
Failed:
    MsgBox "The LL2PP add-in couldn't format this deck: " & Err.Description & vbCrLf & _
        "Try the ""Format LL2PP deck"" button on the Add-ins tab.", vbExclamation, "LL2PP"
End Sub

' The "Format LL2PP deck" button: formats the deck that is open now
Public Sub FormatActiveDeck()
    Dim pres As Presentation
    On Error Resume Next
    Set pres = ActivePresentation
    On Error GoTo Failed
    If pres Is Nothing Then
        MsgBox "Open a deck first (and click Enable Editing if PowerPoint asks).", vbInformation, "LL2PP"
        Exit Sub
    End If
    If MarkerValue(pres) = "" Then
        If MsgBox("This deck wasn't made by LL2PP. Format it anyway?" & vbCrLf & _
            "(All its text will be set to Calibri.)", vbYesNo + vbQuestion, "LL2PP") = vbNo Then Exit Sub
    End If
    FormatDeck pres
    If MarkerValue(pres) <> "" Then SetMarker pres, FORMATTED
    MsgBox "Done. Remember to save the deck.", vbInformation, "LL2PP"
    Exit Sub
Failed:
    MsgBox "Couldn't format this deck: " & Err.Description, vbExclamation, "LL2PP"
End Sub

Private Sub FormatDeck(ByVal pres As Presentation)
    Dim sld As Slide
    Dim shp As Shape
    For Each sld In pres.Slides
        For Each shp In sld.Shapes
            FormatShape shp
        Next shp
    Next sld
End Sub

Private Sub FormatShape(ByVal shp As Shape)
    Dim inner As Shape
    If shp.Type = msoGroup Then
        For Each inner In shp.GroupItems
            FormatShape inner
        Next inner
        Exit Sub
    End If
    If Not shp.HasTextFrame Then Exit Sub
    If Not shp.TextFrame.HasText Then Exit Sub

    With shp.TextFrame.TextRange
        .Font.Name = "Calibri"
        .ParagraphFormat.LineRuleWithin = msoTrue
        .ParagraphFormat.SpaceWithin = 1
    End With
    ' Switching shrink-to-fit off and on makes PowerPoint measure the text again
    With shp.TextFrame2
        If .AutoSize = msoAutoSizeTextToFitShape Then
            .AutoSize = msoAutoSizeNone
            .AutoSize = msoAutoSizeTextToFitShape
        End If
    End With
End Sub

Private Function MarkerValue(ByVal pres As Presentation) As String
    On Error Resume Next
    MarkerValue = CStr(pres.CustomDocumentProperties(MARKER).Value)
End Function

Private Sub SetMarker(ByVal pres As Presentation, ByVal value As String)
    On Error Resume Next
    pres.CustomDocumentProperties(MARKER).Value = value
End Sub

' Puts the button on the Add-ins tab
Private Sub AddButton()
    Dim bar As CommandBar
    Dim btn As CommandBarButton
    On Error Resume Next
    Application.CommandBars(BAR_NAME).Delete
    On Error GoTo 0
    Set bar = Application.CommandBars.Add(Name:=BAR_NAME, Position:=msoBarTop, Temporary:=True)
    Set btn = bar.Controls.Add(Type:=msoControlButton)
    With btn
        .Caption = "Format LL2PP deck"
        .Style = msoButtonCaption
        .OnAction = "FormatActiveDeck"
    End With
    bar.Visible = True
End Sub
