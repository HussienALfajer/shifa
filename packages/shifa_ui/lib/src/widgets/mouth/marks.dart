import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

/// What a mark of the mouth says, in the order of the legend.
enum ShifaToothKind {
  /// It needs treatment.
  found,

  /// The dentist watches it.
  watch,

  /// It was treated.
  has,

  /// No tooth stands there.
  gone,

  /// A treatment is planned.
  plan,

  /// It is to be taken out.
  out,
}

/// A side of a tooth, as a dentist names them.
enum ShifaToothSide {
  /// Towards the middle of the mouth.
  mesial('M'),

  /// Where one chews.
  top('O'),

  /// Towards the back.
  distal('D'),

  /// Towards the cheek or the lip.
  cheek('B'),

  /// Towards the tongue or the palate.
  tongue('L'),

  /// By the gum, on the cheek's side.
  neck('V');

  new(this.letter);

  /// Its name in the picture's file.
  final String letter;
}

/// What is drawn on one tooth.
@immutable
class ShifaToothMarks {
  /// A sound tooth, but for what is named.
  const new({
    this.decay = const {},
    this.filled = const {},
    this.isCrowned = false,
    this.isMissing = false,
    this.isImplant = false,
    this.isOut = false,
    this.isPlanned = false,
    this.isTreated = false,
    this.dot,
  });

  /// Decay, by side.
  final Set<ShifaToothSide> decay;

  /// Fillings, by side.
  final Set<ShifaToothSide> filled;

  /// A crown, or a unit of a bridge.
  final bool isCrowned;

  /// Nothing fills its place.
  final bool isMissing;

  /// An implant stands there, with its crown when [isCrowned].
  final bool isImplant;

  /// It is to be taken out.
  final bool isOut;

  /// Something else is planned on it.
  final bool isPlanned;

  /// Something was done to it, seen or not.
  final bool isTreated;

  /// [ShifaToothKind.found] or [ShifaToothKind.watch]: what was found and has
  /// no shape of its own.
  final ShifaToothKind? dot;

  /// The metal of an implant, waiting for its crown.
  bool get isBarePost => isImplant && !isCrowned;

  /// No crown stands in the place.
  bool get isOpen => isMissing || isBarePost;
}

/// A mark over the picture, on a sheet 350 wide.
typedef ToothBadge = ({ShifaToothKind kind, Offset at, double size});
